/* CIT Student Hub — the admission card email (no DOM; testable in Node).
 * Same look as the exam results email: table layout, inline styles and Arial, so it shows the same in
 * Outlook, Gmail and on phones. The message text comes from the editable Body in the Email step; the
 * student's details, the timetable of their applied papers and the exam-day reminders are added around it. */
(function (root) {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // "No. 484, Havelock Road,\nColombo 06." → "No. 484, Havelock Road, Colombo 06."
  const oneLine = a => String(a || "").split(/\n+/).map(x => x.trim().replace(/,+$/, "")).filter(Boolean).join(", ");
  const LOGO ="https://citsl.lk/assets/new/images/logo-full.png";

  /* data: { name, title, sid, index, email, exam, level, place:{name,address}|null, attestation:bool,
             papers:[{code,name,date,time,venue}], fileName }
     body: the message text after placeholders are filled ("Dear …," first, paragraphs split by blank lines) */
  function compose(data, body) {
    const F = "font-family:Arial,Helvetica,sans-serif;";
    const BLUE = "#0b4aa2", NAVY = "#0b1d55", INK = "#1f2937", MUTED = "#6b7280", LINE = "#e5e7eb", GOLD = "#d4a537";
    const paras = String(body || "").replace(/\r/g, "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const greet = paras.length && /^dear\b/i.test(paras[0]) ? paras.shift() : "";
    // the student's details go straight after the paragraph that mentions the attachment (else after the first)
    let at = paras.findIndex(p => /attach/i.test(p)); at = at < 0 ? Math.min(1, paras.length) : at + 1;
    const before = paras.slice(0, at), after = paras.slice(at);
    const P = p => `<div style="${F}font-size:14px;line-height:22px;color:${INK};margin-top:12px">${esc(p).replace(/\n/g, "<br>")}</div>`;

    const paperRows = data.papers.map((p, i) => {
      const bg = i % 2 ? "#fafbfd" : "#ffffff";
      return `
              <tr>
                <td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg}" valign="top">
                  ${p.code ? `<div style="${F}font-size:11px;letter-spacing:1px;font-weight:bold;color:${BLUE}">${esc(p.code)}</div>` : ""}
                  <div style="${F}font-size:14px;line-height:19px;color:${INK};margin-top:2px">${esc(p.name)}</div>
                  ${p.venue ? `<div style="${F}font-size:12px;line-height:17px;color:${MUTED};margin-top:3px">Venue: ${esc(p.venue)}</div>` : ""}</td>
                <td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg}" align="right" valign="top">
                  <div style="${F}font-size:13px;line-height:18px;color:${INK};font-weight:bold;white-space:nowrap">${esc(p.date || "Date to be announced")}</div>
                  ${p.time ? `<div style="${F}font-size:12px;line-height:17px;color:${MUTED};white-space:nowrap;margin-top:2px">${esc(p.time)}</div>` : ""}</td>
              </tr>`;
    }).join("");

    const tip = (n, t) => `<tr><td width="30" valign="top" style="padding:0 0 10px"><div style="${F}width:22px;height:22px;line-height:22px;border-radius:11px;background-color:${BLUE};color:#ffffff;font-size:12px;font-weight:bold;text-align:center">${n}</div></td>
            <td style="${F}font-size:14px;line-height:21px;color:${INK};padding:1px 0 10px">${t}</td></tr>`;
    const tips = [
      `Bring this <b>Admission Card</b> to <b>every paper</b>${data.attestation ? ", with the <b>attestation completed</b>" : ""}.`,
      `Carry your <b>NIC</b> and <b>Student ID</b> &mdash; both are compulsory.`,
      `Arrive at the exam venue at least <b>30 minutes</b> before the start time.`,
      `Mobile phones, smartwatches and other electronic devices are <b>not allowed</b> in the examination hall.`,
    ].map((t, i) => tip(i + 1, t)).join("");

    const kv = (k, v) => `<td width="50%" style="background-color:#f5f7fb;border-left:4px solid ${BLUE};padding:11px 12px" valign="top">
              <div style="${F}font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold">${k}</div>
              <div style="${F}font-size:15px;color:${INK};font-weight:bold;margin-top:4px">${esc(v || "—")}</div></td>`;

    const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2f7">
  <tr><td align="center" style="padding:20px 8px">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px">

      <!-- logo -->
      <tr><td align="center" style="padding:20px 24px 16px;background-color:#ffffff;border-radius:12px 12px 0 0">
        <img src="${LOGO}" width="190" alt="Chartered Institute of Taxation of Sri Lanka" style="${F}display:block;width:190px;max-width:70%;height:auto;border:0;color:${NAVY};font-size:14px;font-weight:bold">
      </td></tr>

      <!-- header -->
      <tr><td style="background-color:${BLUE};padding:24px 24px 20px">
        <div style="${F}font-size:11px;letter-spacing:2px;color:#c7d7f5;font-weight:bold">CHARTERED INSTITUTE OF TAXATION OF SRI LANKA</div>
        <div style="${F}font-size:24px;line-height:30px;color:#ffffff;font-weight:bold;margin-top:8px">Examination Admission</div>
        <div style="${F}font-size:14px;line-height:20px;color:#dbe6fb;margin-top:4px">${esc(data.exam)}</div>
      </td></tr>
      <tr><td style="background-color:${GOLD};height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>

      <!-- greeting + opening message -->
      <tr><td style="padding:24px 24px 6px">
        ${greet ? `<div style="${F}font-size:16px;line-height:24px;color:${INK}">${esc(greet).replace(/^(Dear\s+)(.+?)(,?)$/i, "$1<b>$2</b>$3")}</div>` : ""}
        ${before.map(P).join("")}
      </td></tr>

      <!-- attachment -->
      <tr><td style="padding:14px 24px 2px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="background-color:#fff8e6;border:1px solid #f1d58a;border-radius:8px;padding:12px 14px">
            <div style="${F}font-size:11px;letter-spacing:1px;color:#8a6a10;font-weight:bold">ATTACHED</div>
            <div style="${F}font-size:14px;line-height:20px;color:${INK};font-weight:bold;margin-top:3px">&#128206; ${esc(data.fileName || "Admission Card.pdf")}</div>
            <div style="${F}font-size:12px;line-height:18px;color:${MUTED};margin-top:2px">Admission Card and Signature Form &mdash; please print it and keep it safe.</div>
          </td></tr>
        </table>
      </td></tr>

      <!-- student no / index no -->
      <tr><td style="padding:16px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>${kv("STUDENT NO", data.sid)}<td width="12" style="font-size:0">&nbsp;</td>${kv("INDEX NO", data.index)}</tr>
        </table>
      </td></tr>
      ${data.place && data.place.name ? `
      <!-- place of examination -->
      <tr><td style="padding:12px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="background-color:#f5f7fb;border-left:4px solid ${BLUE};padding:11px 12px">
            <div style="${F}font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold">PLACE OF EXAMINATION</div>
            <div style="${F}font-size:15px;color:${INK};font-weight:bold;margin-top:4px">${esc(data.place.name)}</div>
            ${data.place.address ? `<div style="${F}font-size:13px;line-height:19px;color:${MUTED};margin-top:2px">${esc(oneLine(data.place.address))}</div>` : ""}
          </td></tr>
        </table>
      </td></tr>` : ""}

      <!-- timetable of the applied papers -->
      <tr><td style="padding:20px 24px 0">
        <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:10px">YOUR EXAMINATION TIMETABLE</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${LINE};border-radius:8px;border-collapse:separate;overflow:hidden">
          <tr>
            <td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}">SUBJECT</td>
            <td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}" align="right">DATE &amp; TIME</td>
          </tr>${paperRows || `
          <tr><td colspan="2" style="${F}padding:12px 14px;font-size:14px;color:${MUTED}">No papers applied.</td></tr>`}
        </table>
      </td></tr>

      <!-- exam-day reminders -->
      <tr><td style="padding:20px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="background-color:#f0f5ff;border:1px solid #d6e3fb;border-radius:10px;padding:16px 16px 6px">
            <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:12px">ON THE DAY OF THE EXAMINATION</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${tips}</table>
          </td></tr>
        </table>
      </td></tr>

      <!-- closing message -->
      <tr><td style="padding:12px 24px 0">
        ${after.map(P).join("")}
      </td></tr>

      <!-- sign-off -->
      <tr><td style="padding:20px 24px 26px">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">Best regards,</div>
        <div style="${F}font-size:15px;line-height:22px;color:${BLUE};font-weight:bold;margin-top:10px">Examinations Division</div>
        <div style="${F}font-size:13px;line-height:20px;color:${MUTED}">Chartered Institute of Taxation of Sri Lanka</div>
      </td></tr>

      <!-- footer -->
      <tr><td style="background-color:#f5f7fb;border-top:1px solid ${LINE};padding:14px 24px;border-radius:0 0 12px 12px">
        <div style="${F}font-size:12px;line-height:18px;color:${MUTED}">Chartered Institute of Taxation of Sri Lanka · No. 484, Havelock Road, Colombo 06</div>
        <div style="${F}font-size:12px;line-height:18px;color:${MUTED}">Tel: 011 205 5201 · 077 088 4927 · <a href="https://www.citsl.lk" style="color:${BLUE};text-decoration:none">www.citsl.lk</a></div>
        <div style="${F}font-size:11px;line-height:17px;color:#9ca3af;margin-top:4px">This email was sent to ${esc(data.email || "you")} with your personal admission card.</div>
      </td></tr>

    </table>
  </td></tr>
</table>`;

    // plain text — same order as the HTML
    const text = [greet, ...before, "",
      `Attached: ${data.fileName || "Admission Card.pdf"} (Admission Card and Signature Form)`, "",
      `Student No: ${data.sid || "—"}`, `Index No:   ${data.index || "—"}`,
      ...(data.place && data.place.name ? [`Place of examination: ${data.place.name}${data.place.address ? ", " + oneLine(data.place.address) : ""}`] : []), "",
      "YOUR EXAMINATION TIMETABLE",
      ...(data.papers.length ? data.papers.map(p => `  ${p.code ? p.code + "  " : ""}${p.name} — ${p.date || "date to be announced"}${p.time ? ", " + p.time : ""}${p.venue ? " (" + p.venue + ")" : ""}`) : ["  No papers applied."]), "",
      "ON THE DAY OF THE EXAMINATION",
      `  1. Bring this Admission Card to every paper${data.attestation ? ", with the attestation completed" : ""}.`,
      "  2. Carry your NIC and Student ID — both are compulsory.",
      "  3. Arrive at the exam venue at least 30 minutes before the start time.",
      "  4. Mobile phones, smartwatches and other electronic devices are not allowed in the examination hall.", "",
      ...after.flatMap(p => [p, ""]),
      "Best regards,", "Examinations Division", "Chartered Institute of Taxation of Sri Lanka",
      "No. 484, Havelock Road, Colombo 06 · Tel: 011 205 5201 · www.citsl.lk"].join("\n").replace(/\n{3,}/g, "\n\n");
    return { html, text };
  }

  const api = { compose };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AdmMail = api;
})(typeof window !== "undefined" ? window : globalThis);
