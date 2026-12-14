/* CIT Student Hub — Members: well-organised repayment reminder emails to members who owe.
   Amounts come from Xero (unpaid invoices) or from the membership fee report (unpaid years) — you choose.
   Same sending options as the other emails: Open in Outlook (you press Send) / email app / send automatically. */
"use strict";
const MMAIL = window.MemberMail;
const memTpl = () => {
  const t = { ...(DB.settings?.memberTpl || {}) };
  // older saved wording had bank and branch in one box ("Commercial Bank, Dehiwala Branch") — let the email split it
  if (t.bank && /,/.test(t.bank) && !t.branch) t.branch = "";
  return { ...MMAIL.DEFAULT_TPL, ...t };
};
const memEmails = m => [...new Set(String(m.email || "").split(/[;,/\s]+/).map(s => s.trim()).filter(isEmail))];

function memberDues(source) {
  return MEMBERS().filter(m => !m.honorary && m.status !== "deceased").map(m => {
    const a = acct(m);
    if (source === "xero") {
      const g = typeof xeroFor === "function" ? xeroFor("member", m.no) : null;
      if (!g || g.due <= 0) return null;
      return { m, a, total: g.due, invoices: g.invoices.slice().sort((x, y) => (x.dueDate || "").localeCompare(y.dueDate || "")), years: [], overdue: g.overdue || 0 };
    }
    if (m.noFeeRecord || a.total <= 0) return null;
    return { m, a, total: a.total, invoices: [], years: m.years.filter(y => y.due > 0).map(y => ({ label: yLabel(y), fee: y.fee, paid: y.paid, due: y.due })) };
  }).filter(Boolean);
}

function memberMailFor(d, source) {
  const emails = memEmails(d.m);
  const msg = MMAIL.compose({ m: { ...d.m, prettyNo: MC.prettyNo(d.m.no) }, source, years: d.years, invoices: d.invoices, total: d.total }, memTpl());
  return { ...msg, to: emails[0] || "", cc: emails[1] || undefined, fileBase: MC.prettyNo(d.m.no).replace(/\s+/g, "") };
}

/* put the styled email on the clipboard (HTML + plain text). Outlook / Gmail paste it with all the colours and boxes;
   WhatsApp and other plain-text apps get the plain text. Returns false if the browser won't allow it. */
async function copyStyled(html, text) {
  try {
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw 0;
    await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
    return true;
  } catch {
    try {   // older browsers: copy a rendered copy of the email
      const d = document.createElement("div"); d.innerHTML = html; d.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(d); const r = document.createRange(); r.selectNodeContents(d);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); const ok = document.execCommand("copy"); sel.removeAllRanges(); d.remove();
      return ok;
    } catch { return false; }
  }
}
/* the member page: the same styled reminder as the Members → Reminders screen */
function profileReminder(m) {
  const a = acct(m), years = m.years.filter(y => y.due > 0).map(y => ({ label: yLabel(y), fee: y.fee, paid: y.paid, due: y.due }));
  return memberMailFor({ m, years, invoices: [], total: a.total }, "fees");
}

async function deliverMemberEmail(msg, mode) {
  if (mode === "auto") {
    const r = await fetch("/api/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: msg.to, cc: msg.cc, subject: msg.subject, text: msg.text, html: msg.html, attachments: [] }) });
    const j = await r.json().catch(() => ({ ok: false, error: r.statusText }));
    if (!r.ok || !j.ok) throw new Error(j.error || "Server error");
    return j.mode || "auto";
  }
  if (mode === "mailto") {
    // an email link can only carry plain text — so the styled reminder goes on the clipboard, and you paste it in (Ctrl+V)
    const styled = await copyStyled(msg.html, msg.text);
    const q = new URLSearchParams({ subject: msg.subject, body: styled ? "" : msg.text.slice(0, 1800) + (msg.text.length > 1800 ? "…" : "") });
    if (msg.cc) q.set("cc", msg.cc);
    location.href = `mailto:${encodeURIComponent(msg.to)}?${q.toString().replace(/\+/g, "%20")}`;
    return "mailto";
  }
  download(`${msg.fileBase} - membership reminder.eml`, emlFile({ to: msg.to, cc: msg.cc, subject: msg.subject, text: msg.text, html: msg.html }));
  return "outlook";
}

async function openMemberReminders(opts = {}) {
  await checkServer();
  DB.memberReminders ||= {};
  let source = opts.source || DB.settings.memberMailSource || (DB.xero ? "xero" : "fees");
  if (source === "xero" && !DB.xero) source = "fees";
  let filter = "all", q = opts.only ? MC.prettyNo(opts.only) : "";
  const busyIds = new Set(), mode = () => sendMode(), canAuto = () => SERVER && SERVER.mode !== "none";
  const when = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const recent = no => { const r = DB.memberReminders[no]; return r && Date.now() - r.at < 30 * 864e5 ? r : null; };
  let list = [];
  const box = d => {
    const m = d.m, emails = memEmails(m), r = DB.memberReminders[m.no], b = busyIds.has(m.no), st = d.a.standing?.state;
    const verb = mode() === "outlook" ? "Open in Outlook" : mode() === "mailto" ? "Open email" : "Send";
    const items = source === "xero"
      ? d.invoices.slice(0, 3).map(i => `<div><span>${esc(i.number || "Invoice")}${i.dueDate ? ` · due ${esc(fmtDay(i.dueDate))}` : ""}</span><b>${rs(i.due)}</b></div>`)
      : d.years.slice(-3).map(y => `<div><span>${esc(y.label)}</span><b>${rs(y.due)}</b></div>`);
    const more = (source === "xero" ? d.invoices.length : d.years.length) - items.length;
    return `<div class="sbox mbox ${r ? "st-prepared" : ""}" data-no="${esc(m.no)}">
      <div class="sb-top">${avatarHtml(m, 36)}<span class="sb-id"><b>${esc((m.title ? m.title + " " : "") + m.name)}</b><span class="dc-no">${esc(MC.prettyNo(m.no))} · ${esc(m.type)}</span></span>
        ${st === "terminated" ? `<span class="chip c-red">Terminated</span>` : st === "suspended" ? `<span class="chip c-orange">Suspended</span>` : ""}</div>
      <div class="mb-amt"><b class="owe">${rs(d.total)}</b><span>${source === "xero" ? `${plural(d.invoices.length, "unpaid invoice")}` : `${plural(d.years.length, "unpaid year")}`}</span></div>
      <div class="mb-items">${items.join("")}${more > 0 ? `<div class="muted">+ ${more} more</div>` : ""}</div>
      <div class="sb-rows"><div><small>Email</small><span class="${emails.length ? "" : "danger"}">${esc(emails.join(", ") || "no email")}</span></div></div>
      ${r ? `<div class="sb-note ${r.mode === "auto" ? "ok" : "prep"}">${r.mode === "auto" ? "✓ Reminder emailed" : r.mode === "mailto" ? "Opened in the email app" : "Outlook reminder made"} ${when(r.at)} · ${rs(r.amount)}</div>` : ""}
      <div class="sb-acts"><button class="btn small" data-a="view">View email</button><button class="btn small" data-a="member">Member</button><span style="flex:1"></span>
        <button class="btn small primary" data-a="send" ${b || !emails.length || (mode() === "auto" && !canAuto()) ? "disabled" : ""}>${b ? '<span class="spin"></span> Working…' : r ? (mode() === "auto" ? "Send again" : verb + " again") : verb}</button></div>
    </div>`;
  };
  const draw = () => {
    list = memberDues(source);
    const T = memTpl(), qq = norm(q);
    const sum = xs => xs.reduce((a, d) => a + d.total, 0);
    const susp = list.filter(d => d.a.standing?.state === "suspended"), term = list.filter(d => d.a.standing?.state === "terminated");
    const done = list.filter(d => recent(d.m.no)), noMail = list.filter(d => !memEmails(d.m).length);
    const shown = list.filter(d => (filter === "all" || (filter === "suspended" ? d.a.standing?.state === "suspended" : filter === "terminated" ? d.a.standing?.state === "terminated"
      : filter === "todo" ? !recent(d.m.no) && memEmails(d.m).length : filter === "done" ? recent(d.m.no) : !memEmails(d.m).length))
      && (!qq || norm(d.m.no + " " + MC.prettyNo(d.m.no) + " " + d.m.name + " " + d.m.email).includes(qq)))
      .sort((a, b) => b.total - a.total);
    const todo = list.filter(d => !recent(d.m.no) && memEmails(d.m).length);
    $("#sheet").innerHTML = `<div class="grab"></div><div class="bar-top"><div><b style="font-size:17px">Membership reminders</b><div class="muted">${plural(list.length, "member")} owe ${rs(sum(list))} · amounts from ${source === "xero" ? `Xero${DB.xero ? " (synced " + ago(DB.xero.syncedAt) + ")" : ""}` : "the membership fee report"}</div></div>${closeBtn}</div>
      <div class="sendhow"><small class="k" style="margin:0 0 6px">Amounts from</small>
        <div class="seg" id="mSrc"><button data-s="xero" class="${source === "xero" ? "on" : ""}" ${DB.xero ? "" : "disabled"}>Xero invoices${DB.xero ? "" : " · not synced"}</button><button data-s="fees" class="${source === "fees" ? "on" : ""}">Membership fee report</button></div>
        <small class="k" style="margin:12px 0 6px">How to send</small>
        <div class="seg" id="mMode">${Object.entries(SEND_MODES).map(([k, [t]]) => `<button data-m="${k}" class="${k === mode() ? "on" : ""}" ${k === "auto" && !canAuto() ? "disabled" : ""}>${t}${k === "auto" && !canAuto() ? " · not set up" : ""}</button>`).join("")}</div>
        <div class="muted" style="font-size:13px;margin-top:6px">${mode() === "outlook" ? "Makes a ready reminder for each member. Outlook opens it — check it and press Send." : mode() === "mailto" ? "Opens your email app and copies the styled reminder — click in the message, press Ctrl+V, then Send. Nothing downloads." : "Sends straight away from the Microsoft 365 mailbox."}</div></div>
      <details class="mprev msgbox"><summary>Message wording &amp; payment details</summary>
        <div class="card form" style="margin-top:8px">
          <div class="field stack"><label>Subject</label><input class="inp" data-t="subject" value="${esc(T.subject)}"></div>
          <div class="field stack"><label>Message</label><textarea rows="3" data-t="message">${esc(T.message)}</textarea></div>
          <div class="field stack"><label>Line after the payment details</label><textarea rows="2" data-t="paid">${esc(T.paid)}</textarea></div>
          <div class="field stack"><label>Pay online at</label><input class="inp" data-t="online" value="${esc(T.online)}"></div>
          <div class="field stack"><label>Bank</label><input class="inp" data-t="bank" value="${esc(T.bank)}"></div>
          <div class="field stack"><label>Branch</label><input class="inp" data-t="branch" value="${esc(T.branch)}"></div>
          <div class="field stack"><label>Account number</label><input class="inp" data-t="account" value="${esc(T.account)}"></div>
          <div class="field stack"><label>Account name</label><input class="inp" data-t="accountName" value="${esc(T.accountName)}"></div>
          <div class="field stack"><label>Sign-off</label><input class="inp" data-t="signoff" value="${esc(T.signoff)}"></div>
          <div class="field stack"><label>Signed by</label><input class="inp" data-t="signName" value="${esc(T.signName)}"></div>
          <div class="field stack"><label>Organisation</label><input class="inp" data-t="signOrg" value="${esc(T.signOrg)}"></div>
          <div class="field"><span class="muted" style="font-size:12.5px">Filled in for each member: {name} {title} {no} {type} {total} {date}</span><button class="link" id="mmReset">Back to the standard wording</button></div>
        </div></details>
      <div class="sbtools">
        <div class="seg" id="mSeg">${[["all", "All owing", list.length], ["todo", "Not reminded", todo.length], ["done", "Reminded (30 days)", done.length], ["suspended", "Suspended", susp.length], ["terminated", "Terminated", term.length], ["nomail", "No email", noMail.length]].map(([k, t, n]) => `<button data-f="${k}" class="${k === filter ? "on" : ""}">${t} <span class="muted">${n}</span></button>`).join("")}</div>
        <div class="search dsearch"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="mQ" type="search" placeholder="Search name, F 014 / A 352 or email" value="${esc(q)}"></div>
      </div>
      <div class="sgrid" id="mGrid">${shown.map(box).join("") || `<div class="card empty dg-full">${list.length ? "No members here." : source === "xero" ? "No member has an unpaid Xero invoice." : "No member owes anything in the fee report."}</div>`}</div>
      <div id="mLog"></div>
      <div class="actions sendbar"><span class="muted">${noMail.length ? `${plural(noMail.length, "member")} without an email will be skipped · ` : ""}Each member gets only their own statement.</span><span style="flex:1"></span>
        <button class="btn primary" id="mAll" ${todo.length && mode() !== "mailto" && !(mode() === "auto" && !canAuto()) ? "" : "disabled"}>${mode() === "outlook" ? "Make Outlook reminders for" : mode() === "mailto" ? "Open email for" : "Send"} all ${todo.length} not reminded</button></div>`;
    $("#sheet").dataset.mode = "memmail";
    $$("#sheet [data-t]").forEach(el => el.oninput = () => { DB.settings.memberTpl = { ...(DB.settings.memberTpl || {}), [el.dataset.t]: el.value }; saveSoon(); });
    $("#mmReset").onclick = () => { delete DB.settings.memberTpl; save(); redraw(); toast("Standard wording restored"); };
    $("#mSrc").onclick = ev => { const b = ev.target.closest("[data-s]"); if (!b || b.disabled) return; source = b.dataset.s; DB.settings.memberMailSource = source; save(); redraw(); };
    $("#mMode").onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b || b.disabled) return; DB.settings.sendMode = b.dataset.m; save(); redraw(); };
    $("#mSeg").onclick = ev => { const b = ev.target.closest("[data-f]"); if (b) { filter = b.dataset.f; redraw(); } };
    $("#mQ").oninput = ev => { q = ev.target.value; const pos = ev.target.selectionStart; redraw(); const i = $("#mQ"); i.focus(); i.setSelectionRange(pos, pos); };
    $("#mAll").onclick = () => runAll();
    $$("#mGrid .mbox").forEach(el => el.onclick = ev => {
      const btn = ev.target.closest("[data-a]"); if (!btn) return;
      const d = list.find(x => x.m.no === el.dataset.no); if (!d) return;
      if (btn.dataset.a === "view") return viewEmail(d);
      if (btn.dataset.a === "member") { closeSheet(); return openMember(d.m.no); }
      if (btn.dataset.a === "send") return one(d, true);
    });
  };
  const redraw = () => { const sh = $("#sheet"), top = sh.scrollTop, log = $("#mLog")?.innerHTML || ""; draw(); $("#mLog").innerHTML = log; sh.scrollTop = top; };
  const viewEmail = d => {
    const msg = memberMailFor(d, source), ov = document.createElement("div"); ov.className = "cardview";
    ov.innerHTML = `<div class="cv-in"><div class="cv-bar"><div style="min-width:0"><b>${esc(d.m.name)}</b><div class="muted" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">To: ${esc(msg.to || "—")}${msg.cc ? " · Cc: " + esc(msg.cc) : ""} · Subject: ${esc(msg.subject)}</div></div><span style="flex:1"></span><button class="btn small" id="cvX">Close</button></div>
      <div class="cv-pages" style="background:#fff;padding:0">${msg.html}</div></div>`;
    document.body.appendChild(ov);
    ov.onclick = ev => { if (ev.target === ov) ov.remove(); }; $("#cvX", ov).onclick = () => ov.remove();
  };
  const one = async (d, single) => {
    const msg = memberMailFor(d, source);
    if (!msg.to) return toast("This member has no email");
    if (single && mode() === "auto" && SERVER?.mode !== "test" && !confirm(`Send the reminder to ${d.m.name} (${msg.to})?`)) return false;
    busyIds.add(d.m.no); if (single) redraw();
    let ok = true;
    try {
      const how = await deliverMemberEmail(msg, mode());
      DB.memberReminders[d.m.no] = { at: Date.now(), mode: how === "outlook" || how === "mailto" ? how : "auto", amount: d.total, source };
      if (single) toast(how === "outlook" ? `Outlook reminder for ${d.m.name} downloaded — open it and press Send` : how === "mailto" ? `Email opened for ${d.m.name} — the styled reminder is copied: click in the message and press Ctrl+V` : `Reminder sent to ${d.m.name}`);
    } catch (err) { ok = false; toast("Failed: " + err.message); }
    busyIds.delete(d.m.no); save();
    if (single && $("#sheet").dataset.mode === "memmail") redraw();
    return ok;
  };
  let running = false;
  const runAll = async () => {
    const todo = list.filter(d => !recent(d.m.no) && memEmails(d.m).length);
    if (!todo.length || running) return;
    if (mode() === "outlook" && !confirm(`Make ${todo.length} Outlook reminders? Each one downloads as a file — open it in Outlook and press Send. If the browser asks to download multiple files, choose Allow.`)) return;
    if (mode() === "auto" && SERVER?.mode !== "test" && !confirm(`Send ${todo.length} reminder emails now? Each member gets only their own statement.`)) return;
    running = true; let stop = false, done = 0, bad = 0;
    $("#mLog").innerHTML = `<div class="card sendbox"><div class="sendtop"><b id="mT">${mode() === "auto" ? "Sending…" : "Making reminders…"}</b><button class="link danger" id="mStop">Stop</button></div><div class="rvprog"><i id="mBar"></i></div></div>`;
    $("#mStop").onclick = () => { stop = true; }; $("#mAll").disabled = true;
    for (const d of todo) {
      if (stop || $("#sheet").dataset.mode !== "memmail") break;
      if (!(await one(d, false))) bad++; done++;
      if ($("#mBar")) $("#mBar").style.width = (100 * done / todo.length) + "%";
      const el = $(`#mGrid .mbox[data-no="${CSS.escape(d.m.no)}"]`); if (el) el.outerHTML = box(d);
      await new Promise(ok => setTimeout(ok, mode() === "auto" && SERVER?.site === "vercel" ? 2100 : 350));
    }
    running = false;
    const did = mode() === "outlook" ? "Outlook reminders made — open each and press Send" : mode() === "auto" ? "sent" : "done";
    if ($("#mT")) { $("#mT").textContent = `${done - bad} ${did}${bad ? ` · ${bad} failed` : ""}${done < todo.length ? ` · ${todo.length - done} not done (stopped)` : ""}`; $("#mStop")?.remove(); }
    setTimeout(() => { if ($("#sheet").dataset.mode === "memmail") redraw(); }, 600);
  };
  if (!$("#sheet").classList.contains("on")) openSheet("");
  $("#sheet").classList.add("wide");
  draw();
}

/* buttons: Members tab header + each member's page */
const _renderMembersMM = renderMembers;
renderMembers = function () {
  _renderMembersMM();
  const tb = $("#v-mem .titlebar"); if (!tb || $("#mmOpen")) return;
  tb.insertAdjacentHTML("beforeend", `<button class="btn small primary" id="mmOpen" style="margin-left:8px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>Email reminders</button>`);
  $("#mmOpen").onclick = () => openMemberReminders();
};
const _renderMemberProfileMM = renderMemberProfile;
renderMemberProfile = function (m) {
  _renderMemberProfileMM(m);
  const acts = $("#v-mprof .ans-acts"); if (!acts) return;
  const owes = acct(m).total > 0 || (typeof xeroFor === "function" && xeroFor("member", m.no)?.due > 0);
  if (!owes) return;
  acts.insertAdjacentHTML("afterbegin", `<button class="btn small primary" id="mmOne"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>Repayment email</button>`);
  $("#mmOne").onclick = () => openMemberReminders({ only: m.no });
};
