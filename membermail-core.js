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
    online: "https://citsl.lk/payment",
    bank: "Commercial Bank",
    branch: "Dehiwala",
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

    // payment details (older saved settings had "Commercial Bank, Dehiwala Branch" in one box)
    let bank = T(P.bank), branch = T(P.branch);
    if (!branch && /,/.test(bank)) { const i = bank.lastIndexOf(","); branch = bank.slice(i + 1).replace(/\s*branch\s*$/i, "").trim(); bank = bank.slice(0, i).trim(); }
    const payUrl = /^https?:\/\//i.test(T(P.online)) ? T(P.online) : "https://" + T(P.online);

    // plain text
    const text = [dear, "", msg, "", `Membership No: ${v.no}`, `Member type:   ${v.type}`, `Statement date: ${v.date}`, "",
      data.source === "xero" ? "OUTSTANDING INVOICES" : "OUTSTANDING MEMBERSHIP YEARS",
      ...lines.map(l => `  ${l.a}${l.b ? " — " + l.b : ""}${l.c ? " — due " + l.c : ""}: ${rs(l.d)}`), "",
      `TOTAL OUTSTANDING: ${rs(data.total)}`, "", "PAYMENT OPTIONS", "",
      "1. Online Payment", `   🔗 ${payUrl}`, "",
      "2. Bank Transfer / Direct Deposit", `   Bank: ${bank}`, `   Account Name: ${P.accountName}`, `   Account No.: ${P.account}`, `   Branch: ${branch}`, "",
      `Please use your membership number (${v.no}) as the payment reference.`, "",
      paidLine, "", P.signoff, P.signName, P.signOrg].join("\n");

    // short, neat version for the email-app link (Outlook opens straight away, no download).
    // An email link can only carry plain text, so this uses lines and symbols instead of colours, and stays short
    // enough for Outlook to accept it.
    // "bold" headings: Unicode sans-serif bold letters show bold in any email app (plain text can't carry real bold).
    // Only for short headings — never for numbers people copy (account no.), which must stay normal digits.
    const B = t => String(t).replace(/[A-Za-z]/g, c => String.fromCodePoint((c <= "Z" ? 0x1D5D4 - 65 : 0x1D5EE - 97) + c.charCodeAt(0)));
    const RULE = "━━━━━━━━━━";
    const build = (B, B2 = B) => [dear, "", msg, "",
      `🔷 Membership No: ${v.no}${v.type ? " (" + v.type + ")" : ""}`, "",
      `📋 ${B2(data.source === "xero" ? "OUTSTANDING INVOICES" : "OUTSTANDING FEES")}`, RULE,
      ...lines.slice(0, 10).map(l => `${l.late ? "🔴" : "▸"} ${l.a}${l.c ? " (due " + l.c + ")" : ""} – ${rs(l.d)}`),
      ...(lines.length > 10 ? [`▸ … and ${lines.length - 10} more`] : []),
      RULE, `💰 ${B("TOTAL DUE")}: ${rs(data.total)}`, "",
      `💳 ${B("PAYMENT OPTIONS")}`, "",
      "🟦 1. Online Payment", `🔗 ${payUrl}`, "",
      "🟩 2. Bank Transfer / Direct Deposit", `Bank: ${bank}`, `Account Name: ${P.accountName}`, `Account No.: ${P.account}`, `Branch: ${branch}`, "",
      `📝 Please use your membership number (${v.no}) as the payment reference.`, "",
      paidLine, "", P.signoff, P.signName, P.signOrg].join("\n");
    // keep the whole email link under ~2,000 characters (older Outlook refuses longer links): bold letters take
    // a lot of room in a link, so a long statement falls back to normal letters
    const linkLen = t => encodeURIComponent(subject).length + encodeURIComponent(t).length + 60;
    const N = t => t;
    const mailText = [build(B), build(B, N), build(N)].find(t => linkLen(t) <= 2000) || build(N);


    // HTML — tables + inline styles only, so it looks the same in Outlook, Gmail and on phones
    const F = "font-family:Arial,Helvetica,sans-serif;", BLUE = "#0b4aa2", NAVY = "#08306b", GOLD = "#d4a537", INK = "#1f2937", MUTED = "#6b7280", LINE = "#e5e7eb";
    const isX = data.source === "xero", nLate = lines.filter(l => l.late).length;
    const th = (t, al) => `<td style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}"${al ? ` align="${al}"` : ""}>${t}</td>`;
    const head = isX ? th("INVOICE") + th("DUE DATE") : `<td colspan="2" style="${F}padding:10px 14px;font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold;background-color:#f3f6fb;border-bottom:1px solid ${LINE}">MEMBERSHIP YEAR</td>`;
    const rowsHtml = lines.map((l, i) => {
      const bg = i % 2 ? "#fafbfd" : "#ffffff", td = `${F}padding:12px 14px;border-bottom:1px solid ${LINE};background-color:${bg};`;
      const what = `<div style="${F}font-size:14px;font-weight:bold;color:${INK}">${esc(l.a)}</div>${l.b ? `<div style="${F}font-size:12px;color:${MUTED};margin-top:2px">${esc(l.b)}</div>` : ""}`;
      const amt = `<td style="${td}font-size:14px;font-weight:bold;color:${INK};white-space:nowrap" align="right">${esc(rs(l.d))}</td>`;
      return isX
        ? `<tr><td style="${td}">${what}</td><td style="${td}font-size:13px;color:${l.late ? "#c5221f" : INK};white-space:nowrap">${esc(l.c)}${l.late ? `<div style="${F}font-size:10px;letter-spacing:1px;font-weight:bold;color:#c5221f;margin-top:2px">OVERDUE</div>` : ""}</td>${amt}</tr>`
        : `<tr><td colspan="2" style="${td}">${what}</td>${amt}</tr>`;
    }).join("");
    const box = (label, val) => `<td width="50%" style="background-color:#f5f7fb;border-left:4px solid ${BLUE};padding:11px 12px" valign="top">
        <div style="${F}font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold">${label}</div>
        <div style="${F}font-size:15px;color:${INK};font-weight:bold;margin-top:4px">${esc(val)}</div></td>`;
    const button = (href, label, bg) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:8px"><a href="${esc(href)}" target="_blank" style="${F}display:inline-block;padding:12px 26px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px">${label}</a></td></tr></table>`;
    const kv = (k, val, big) => `<tr><td style="${F}padding:9px 0;border-bottom:1px solid #e3e9f3;font-size:13px;color:${MUTED};white-space:nowrap" width="120" valign="top">${k}</td>
        <td style="${F}padding:9px 0;border-bottom:1px solid #e3e9f3;font-size:${big ? 18 : 14}px;${big ? "letter-spacing:1.5px;" : ""}color:${big ? NAVY : INK};font-weight:bold">${esc(val)}</td></tr>`;
    const optHead = (n, title, sub, col) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="34" valign="top"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="34" height="34" align="center" valign="middle" bgcolor="${col}" style="width:34px;height:34px;background-color:${col};border-radius:17px;${F}font-size:16px;line-height:34px;font-weight:bold;color:#ffffff">${n}</td></tr></table></td>
        <td style="padding-left:12px" valign="top"><div style="${F}font-size:16px;line-height:20px;font-weight:bold;color:${INK}">${title}</div><div style="${F}font-size:12px;color:${MUTED};margin-top:2px">${sub}</div></td></tr></table>`;

    const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2f7">
  <tr><td align="center" style="padding:20px 8px">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px">

      <!-- header -->
      <tr><td bgcolor="${BLUE}" style="background-color:${BLUE};padding:26px 24px 22px;border-radius:11px 11px 0 0">
        <div style="${F}font-size:11px;letter-spacing:2px;color:#c7d7f5;font-weight:bold">CHARTERED INSTITUTE OF TAXATION OF SRI LANKA</div>
        <div style="${F}font-size:26px;line-height:32px;color:#ffffff;font-weight:bold;margin-top:10px">Membership Subscription</div>
        <div style="${F}font-size:14px;line-height:20px;color:#dbe6fb;margin-top:4px">Payment reminder · ${esc(v.date)}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px"><tr>
          <td bgcolor="${GOLD}" style="background-color:${GOLD};border-radius:20px;padding:6px 14px;${F}font-size:12px;font-weight:bold;letter-spacing:1px;color:${NAVY}">AMOUNT DUE&nbsp;&nbsp;${esc(rs(data.total))}</td>
        </tr></table>
      </td></tr>
      <tr><td style="background-color:${GOLD};height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>

      <!-- greeting + message -->
      <tr><td style="padding:24px 24px 6px">
        <div style="${F}font-size:16px;line-height:24px;color:${INK}">Dear <b>${esc((m.title ? m.title + " " : "") + m.name)}</b>,</div>
        <div style="${F}font-size:14px;line-height:22px;color:${INK};margin-top:12px">${esc(msg)}</div>
      </td></tr>

      <!-- membership no / type -->
      <tr><td style="padding:16px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${box("MEMBERSHIP NO", v.no)}<td width="12" style="font-size:0">&nbsp;</td>${box("MEMBER TYPE", v.type || "—")}
        </tr></table>
      </td></tr>

      <!-- what is owed -->
      <tr><td style="padding:22px 24px 0">
        <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:10px">${isX ? "OUTSTANDING INVOICES" : "OUTSTANDING MEMBERSHIP YEARS"}${nLate ? ` <span style="color:#c5221f">· ${nLate} OVERDUE</span>` : ""}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${LINE};border-radius:8px;border-collapse:separate">
          <tr>${head}${th("AMOUNT DUE", "right")}</tr>
          ${rowsHtml}
        </table>
      </td></tr>

      <!-- total -->
      <tr><td style="padding:18px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td align="center" bgcolor="#fef3e2" style="background-color:#fef3e2;border:2px solid #b45309;border-radius:12px;padding:18px 16px">
            <div style="${F}font-size:11px;letter-spacing:2px;color:#b45309;font-weight:bold">TOTAL OUTSTANDING</div>
            <div style="${F}font-size:32px;line-height:38px;color:#b45309;font-weight:bold;margin-top:4px">${esc(rs(data.total))}</div>
            <div style="padding-top:12px" align="center">${button(payUrl, "Pay online now &rarr;", "#b45309")}</div>
          </td></tr>
        </table>
      </td></tr>

      <!-- payment options -->
      <tr><td style="padding:26px 24px 0">
        <div style="${F}font-size:12px;letter-spacing:1.5px;color:${BLUE};font-weight:bold;margin-bottom:12px">PAYMENT OPTIONS</div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #cfe0f7;border-radius:10px;border-collapse:separate">
          <tr><td bgcolor="#f2f7fe" style="background-color:#f2f7fe;padding:16px;border-radius:10px">
            ${optHead(1, "Online Payment", "Quick and secure — by card or online banking", BLUE)}
            <div style="padding:12px 0 2px 46px">
              <div style="${F}font-size:14px;line-height:20px;margin-bottom:12px">&#128279; <a href="${esc(payUrl)}" target="_blank" style="color:${BLUE};font-weight:bold;text-decoration:underline">${esc(payUrl)}</a></div>
              ${button(payUrl, "Pay online", BLUE)}
            </div>
          </td></tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="12" style="font-size:0;line-height:0">&nbsp;</td></tr></table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #cfe0f7;border-radius:10px;border-collapse:separate">
          <tr><td bgcolor="#f2f7fe" style="background-color:#f2f7fe;padding:16px;border-radius:10px">
            ${optHead(2, "Bank Transfer / Direct Deposit", "At any branch, ATM/CDM or by online transfer", NAVY)}
            <div style="padding:8px 0 0 46px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${kv("Bank", bank)}${kv("Account Name", P.accountName)}${kv("Account No.", P.account, true)}${kv("Branch", branch)}
              </table>
            </div>
          </td></tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px"><tr>
          <td bgcolor="#fff8e6" style="background-color:#fff8e6;border-left:4px solid ${GOLD};padding:11px 14px;${F}font-size:13px;line-height:20px;color:${INK}">
            Please use your membership number <b>${esc(v.no)}</b> as the payment reference.</td></tr></table>
      </td></tr>

      <!-- already paid -->
      <tr><td style="padding:20px 24px 0">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">${esc(paidLine)}</div>
      </td></tr>

      <!-- sign-off -->
      <tr><td style="padding:20px 24px 26px">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">${esc(P.signoff)}</div>
        <div style="${F}font-size:15px;line-height:22px;color:${BLUE};font-weight:bold;margin-top:10px">${esc(P.signName)}</div>
        <div style="${F}font-size:13px;line-height:20px;color:${MUTED}">${esc(P.signOrg)}</div>
      </td></tr>

      <tr><td bgcolor="#f5f7fb" style="background-color:#f5f7fb;border-top:1px solid ${LINE};padding:14px 24px;border-radius:0 0 11px 11px">
        <div style="${F}font-size:12px;line-height:18px;color:${MUTED}">Chartered Institute of Taxation of Sri Lanka · No. 484, Havelock Road, Colombo 06 · info@citsl.lk · 011 205 5201</div>
      </td></tr>

    </table>
  </td></tr>
</table>`;
    return { subject, text, html, mailText };
  }

  const api = { compose, DEFAULT_TPL };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.MemberMail = api;
})(typeof window !== "undefined" ? window : globalThis);
