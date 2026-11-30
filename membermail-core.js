/* CIT Student Hub — membership subscription reminder email (no DOM; testable in Node).
 * One well-organised email per member with what they owe — either the unpaid years from the membership fee
 * report, or their unpaid Xero invoices — the total, and how to pay. Same look as the results emails
 * (table layout + inline styles + Arial) so it shows the same in Outlook, Gmail and on phones. */
(function (root) {
  "use strict";
  const T = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rs = n => "Rs " + Math.round(+n || 0).toLocaleString("en-LK");
  const fill = (t, v) => String(t || "").replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const day = d => d ? new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

  const DEFAULT_TPL = {
    subject: "Membership subscription – outstanding balance ({no})",
    message: "This is a kind reminder that the membership subscription below is still outstanding on your {type} membership. We would be grateful if you could settle the balance at your earliest convenience.",
    paid: "If you have already made this payment, please reply to this email with the payment date and a copy of the slip, so we can update our records.",
    online: "citsl.lk/payment",
    bank: "Commercial Bank, Dehiwala Branch",
    account: "1580006485",
    accountName: "Chartered Institute of Taxation of Sri Lanka",
    signoff: "Thank you,",
    signName: "Membership Division",
    signOrg: "Chartered Institute of Taxation of Sri Lanka",
  };

  /* data: { m: {no, prettyNo, type, title, name}, source: "fees"|"xero", years: [{label, fee, paid, due}], invoices: [{number, date, dueDate, total, paid, due, reference, lines}], total, email } */
  function compose(data, tpl = {}) {
    const P = { ...DEFAULT_TPL, ...tpl }, m = data.m;
    const v = { name: m.name, title: m.title || "", no: m.prettyNo || m.no, type: m.type || "", total: rs(data.total), date: day(new Date().toISOString()) };
    const subject = fill(P.subject, v), msg = fill(P.message, v), paidLine = fill(P.paid, v);
    const dear = `Dear ${m.title ? m.title + " " : ""}${m.name},`;
    const lines = data.source === "xero"
      ? data.invoices.map(i => ({ a: i.number || "Invoice", b: [i.reference, i.lines?.[0]].filter(Boolean).join(" · "), c: i.dueDate ? day(i.dueDate) : day(i.date), d: i.due, late: i.dueDate && i.dueDate < new Date().toISOString().slice(0, 10) }))
      : data.years.map(y => ({ a: y.label, b: y.fee ? `Fee ${rs(y.fee)}${y.paid ? ` · paid ${rs(y.paid)}` : ""}` : "", c: "", d: y.due }));

    // plain text
    const text = [dear, "", msg, "", `Membership No: ${v.no}`, `Member type:   ${v.type}`, `Statement date: ${v.date}`, "",
      data.source === "xero" ? "OUTSTANDING INVOICES" : "OUTSTANDING MEMBERSHIP YEARS",
      ...lines.map(l => `  ${l.a}${l.b ? " — " + l.b : ""}${l.c ? " — due " + l.c : ""}: ${rs(l.d)}`), "",
      `TOTAL OUTSTANDING: ${rs(data.total)}`, "", "HOW TO PAY",
      `  1. Online: ${P.online}`, `  2. Bank: ${P.bank} — A/C ${P.account} — ${P.accountName}`, `     Please write your membership number (${v.no}) as the reference.`, "",
      paidLine, "", P.signoff, P.signName, P.signOrg].join("\n");

    // HTML
    const F = "font-family:Arial,Helvetica,sans-serif;", BLUE = "#0b4aa2", INK = "#1f2937", MUTED = "#6b7280", LINE = "#e5e7eb";
    const head = data.source === "xero"
      ? `<td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}">INVOICE</td><td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}">DUE DATE</td>`
      : `<td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}" colspan="2">MEMBERSHIP YEAR</td>`;
    const rowsHtml = lines.map((l, i) => { const bg = i % 2 ? "#fafbfd" : "#ffffff";
      return data.source === "xero"
        ? `<tr><td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg}"><div style="${F}font-size:14px;font-weight:bold;color:${INK}">${esc(l.a)}</div>${l.b ? `<div style="${F}font-size:12px;color:${MUTED};margin-top:2px">${esc(l.b)}</div>` : ""}</td>
            <td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg};font-size:13px;color:${l.late ? "#c5221f" : INK};white-space:nowrap">${esc(l.c)}${l.late ? `<div style="${F}font-size:11px;font-weight:bold;color:#c5221f">OVERDUE</div>` : ""}</td>
            <td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg};font-size:14px;font-weight:bold;color:${INK};white-space:nowrap" align="right">${esc(rs(l.d))}</td></tr>`
        : `<tr><td colspan="2" style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg}"><div style="${F}font-size:14px;font-weight:bold;color:${INK}">${esc(l.a)}</div>${l.b ? `<div style="${F}font-size:12px;color:${MUTED};margin-top:2px">${esc(l.b)}</div>` : ""}</td>
            <td style="${F}padding:11px 14px;border-bottom:1px solid ${LINE};background-color:${bg};font-size:14px;font-weight:bold;color:${INK};white-space:nowrap" align="right">${esc(rs(l.d))}</td></tr>`; }).join("");
    const box = (label, val) => `<td style="background-color:#f5f7fb;border-left:4px solid ${BLUE};padding:11px 12px" valign="top">
        <div style="${F}font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold">${label}</div>
        <div style="${F}font-size:15px;color:${INK};font-weight:bold;margin-top:4px">${esc(val)}</div></td>`;
    const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2f7">
  <tr><td align="center" style="padding:20px 8px">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px">

      <tr><td style="background-color:${BLUE};padding:24px 24px 20px;border-radius:11px 11px 0 0">
        <div style="${F}font-size:11px;letter-spacing:2px;color:#c7d7f5;font-weight:bold">CHARTERED INSTITUTE OF TAXATION OF SRI LANKA</div>
        <div style="${F}font-size:24px;line-height:30px;color:#ffffff;font-weight:bold;margin-top:8px">Membership Subscription</div>
        <div style="${F}font-size:14px;line-height:20px;color:#dbe6fb;margin-top:4px">Statement of outstanding fees · ${esc(v.date)}</div>
      </td></tr>
      <tr><td style="background-color:#d4a537;height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>

      <tr><td style="padding:24px 24px 6px">
        <div style="${F}font-size:16px;line-height:24px;color:${INK}">Dear <b>${esc((m.title ? m.title + " " : "") + m.name)}</b>,</div>
        <div style="${F}font-size:14px;line-height:22px;color:${INK};margin-top:12px">${esc(msg)}</div>
      </td></tr>

      <tr><td style="padding:16px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${box("MEMBERSHIP NO", v.no)}<td width="10" style="font-size:0">&nbsp;</td>${box("MEMBER TYPE", v.type)}
        </tr></table>
      </td></tr>

      <tr><td style="padding:20px 24px 0">
        <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:10px">${data.source === "xero" ? "OUTSTANDING INVOICES" : "OUTSTANDING MEMBERSHIP YEARS"}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${LINE};border-radius:8px;border-collapse:separate">
          <tr>${head}<td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}" align="right">AMOUNT DUE</td></tr>
          ${rowsHtml}
        </table>
      </td></tr>

      <tr><td style="padding:18px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td align="center" style="background-color:#fef3e2;border:2px solid #b45309;border-radius:10px;padding:16px">
            <div style="${F}font-size:11px;letter-spacing:2px;color:#b45309;font-weight:bold">TOTAL OUTSTANDING</div>
            <div style="${F}font-size:28px;line-height:34px;color:#b45309;font-weight:bold;margin-top:4px">${esc(rs(data.total))}</div>
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:22px 24px 0">
        <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:10px">HOW TO PAY</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${LINE};border-radius:8px;border-collapse:separate">
          <tr><td style="${F}padding:12px 14px;border-bottom:1px solid ${LINE};font-size:14px;color:${INK}" valign="top" width="34"><b style="color:${BLUE}">1</b></td>
            <td style="${F}padding:12px 14px 12px 0;border-bottom:1px solid ${LINE};font-size:14px;line-height:21px;color:${INK}"><b>Online</b> — pay at <a href="https://${esc(P.online.replace(/^https?:\/\//, ""))}" style="color:${BLUE};font-weight:bold">${esc(P.online)}</a></td></tr>
          <tr><td style="${F}padding:12px 14px;font-size:14px;color:${INK}" valign="top" width="34"><b style="color:${BLUE}">2</b></td>
            <td style="${F}padding:12px 14px 12px 0;font-size:14px;line-height:21px;color:${INK}"><b>Bank deposit / transfer</b><br>
              ${esc(P.bank)}<br>Account No: <b>${esc(P.account)}</b><br>Account name: ${esc(P.accountName)}<br>
              <span style="color:${MUTED};font-size:13px">Please write your membership number <b style="color:${INK}">${esc(v.no)}</b> as the reference.</span></td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:20px 24px 0">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">${esc(paidLine)}</div>
      </td></tr>

      <tr><td style="padding:20px 24px 26px">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">${esc(P.signoff)}</div>
        <div style="${F}font-size:15px;line-height:22px;color:${BLUE};font-weight:bold;margin-top:10px">${esc(P.signName)}</div>
        <div style="${F}font-size:13px;line-height:20px;color:${MUTED}">${esc(P.signOrg)}</div>
      </td></tr>

      <tr><td style="background-color:#f5f7fb;border-top:1px solid ${LINE};padding:14px 24px;border-radius:0 0 11px 11px">
        <div style="${F}font-size:12px;line-height:18px;color:${MUTED}">Chartered Institute of Taxation of Sri Lanka · No. 484, Havelock Road, Colombo 06 · info@citsl.lk · 011 205 5201</div>
      </td></tr>

    </table>
  </td></tr>
</table>`;
    return { subject, text, html };
  }

  const api = { compose, DEFAULT_TPL };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.MemberMail = api;
})(typeof window !== "undefined" ? window : globalThis);
