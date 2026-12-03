/* CIT Student Hub — Exam results → Transcripts: an A4 PDF transcript for every student in a results list
   (with marks, per the CIT result sheet structure + logo), to download (ZIP or separate files) and/or email.
   The letter date, exam name, month and "held in" text are set per list. */
"use strict";
const TR = window.Transcript;

// one settings object per list (filled with defaults once) so what you type is what the preview and PDFs use
function trSettings(batch) {
  const d = TR.defaults(batch);
  batch.transcript ||= {};
  // lists set up before the letterhead layout existed: switch them to printing on the letterhead, no logo
  if ((batch.transcript.v || 1) < 3) { Object.assign(batch.transcript, { layout: "letterhead", letterhead: false, topMm: 60, bottomMm: 34, v: 3 }); delete batch.transcript.headMm; }
  // v4 follows the Word template's heading wording: "ANALYST LEVEL II – (ENGLISH MEDIUM) 2025/B1" / "EXAMINATION - AUGUST 2026"
  const t = batch.transcript;
  if ((t.v || 1) < 4) {
    if (!t.examName || /EXAMINATION\s*$/i.test(t.examName)) t.examName = d.examName;
    if (!t.examMonth || /^[A-Za-z]+\s+\d{4}$/.test(t.examMonth.trim())) t.examMonth = d.examMonth;
    if (/^[A-Za-z]+\s*-\s*\d{4}$/.test(t.heldIn || "")) t.heldIn = t.heldIn.replace(/\s*-\s*/, " ");
    t.v = 4;
  }
  // v5: a closing line for every result (Completed / Re-Referred / Referred / Fail / Absent) replaces the single completed line
  if (t.v < 5) { delete t.completedLine; t.v = 5; }
  for (const k of Object.keys(d)) if (!(k in batch.transcript)) batch.transcript[k] = d[k];
  // always printed on the CIT letterhead paper: never the plain layout, never above the printed logo
  Object.assign(t, { layout: "letterhead", letterhead: false });
  if (t.v < 6) { if (+t.topMm === 60 || !t.topMm) t.topMm = d.topMm; t.v = 6; }   // v6: Date block moved up beside the logo
  if (!(+t.topMm >= 40)) t.topMm = d.topMm;
  return batch.transcript;
}
/* the Word template uses Aptos; the PDF can only use it if it is installed on this computer */
function aptosInstalled() {
  try {
    const c = document.createElement("canvas").getContext("2d"), w = f => { c.font = `40px ${f}`; return c.measureText("mmmmmmmmmmlliWWQ").width; };
    return w("Aptos, monospace") !== w("monospace") || w("Aptos, serif") !== w("serif");
  } catch { return true; }
}
const trPages = (batch, r) => [TR.page(batch, r, trSettings(batch))];
const trPdf = (batch, r) => pagesToPdf(trPages(batch, r));

function trMail(batch, r, pdfB64) {
  const m = TR.email(batch, r, trSettings(batch));
  return { ...m, to: String(r.email || "").trim(), cc: batch.cc || undefined, pdfB64 };
}
async function deliverTranscript(batch, r, mode) {
  const pdf = await trPdf(batch, r), filename = TR.fileName(r);
  if (mode === "mailto") {
    download(filename, pdf);
    const m = trMail(batch, r), q = new URLSearchParams({ subject: m.subject, body: m.text });
    setTimeout(() => { location.href = `mailto:${encodeURIComponent(m.to)}?${q.toString().replace(/\+/g, "%20")}`; }, 300);
    return "mailto";
  }
  const m = trMail(batch, r, await blobToBase64(pdf));
  if (mode === "auto") {
    const res = await fetch("/api/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: m.to, cc: m.cc, subject: m.subject, text: m.text, html: m.html, attachments: [{ filename, base64: m.pdfB64 }] }) });
    const j = await res.json().catch(() => ({ ok: false, error: res.statusText }));
    if (!res.ok || !j.ok) throw new Error(j.error || "Server error");
    return "auto";
  }
  download(filename.replace(/\.pdf$/i, "") + " - email.eml", emlFile({ to: m.to, cc: m.cc, subject: m.subject, text: m.text, html: m.html, filename, pdfB64: m.pdfB64 }));
  return "outlook";
}

function openTranscripts(batch) {
  const S = trSettings(batch);
  let filter = "all", q = "", preview = batch.rows[0]?.id;
  const busyIds = new Set(), mode = () => attachSendMode(), canAuto = () => SERVER && SERVER.mode !== "none";
  const when = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const box = r => {
    const ok = RM.isEmail(r.email), b = busyIds.has(r.id), t = r.tr || {};
    const verb = mode() === "outlook" ? "Open in Outlook" : mode() === "mailto" ? "Open email" : "Send";
    const k = RM.outcome(r), label = RM.overallLabel(r);
    return `<div class="sbox rbox ${t.at ? "st-prepared" : ""}" data-r="${esc(r.id)}">
      <div class="sb-top"><span class="dc-av" style="background:${color(r.name)}">${esc(initials(r.name) || "?")}</span>
        <span class="sb-id"><b>${esc(r.name)}</b><span class="dc-no">${esc(r.sid || "no student no")}</span></span>
        <span class="chip ${k === "completed" ? "c-green" : k === "absent" ? "c-gray" : /fail/i.test(label) ? "c-red" : "c-orange"}">${esc(label)}</span></div>
      <div class="sb-rows"><div><small>Index no</small><span>${esc(r.index || "—")}</span></div><div><small>Email</small><span class="${ok ? "" : "danger"}">${esc(r.email || "no email")}</span></div></div>
      <div class="sb-file">📄 <span>${esc(TR.fileName(r))}</span></div>
      ${t.at ? `<div class="sb-note ${t.mode === "auto" ? "ok" : "prep"}">${t.mode === "auto" ? "✓ Transcript emailed" : t.mode === "mailto" ? "Opened in the email app" : "Outlook email made"} ${when(t.at)}</div>` : ""}
      <div class="sb-acts"><button class="btn small" data-a="view">View</button><button class="btn small" data-a="pdf">PDF</button><span style="flex:1"></span>
        <button class="btn small primary" data-a="send" ${b || !ok || (mode() === "auto" && !canAuto()) ? "disabled" : ""}>${b ? '<span class="spin"></span> Working…' : t.at ? (mode() === "auto" ? "Send again" : verb + " again") : verb}</button></div></div>`;
  };
  const draw = () => {
    const qq = norm(q);
    const list = batch.rows.filter(r => (filter === "all" || (filter === "done" ? r.tr?.at : filter === "todo" ? !r.tr?.at && RM.isEmail(r.email) : RM.outcome(r) === filter))
      && (!qq || norm(r.name + " " + r.sid + " " + r.index + " " + r.email).includes(qq)));
    const done = batch.rows.filter(r => r.tr?.at).length, todo = batch.rows.filter(r => !r.tr?.at && RM.isEmail(r.email)).length;
    const k = { completed: 0, referred: 0, absent: 0 }; batch.rows.forEach(r => k[RM.outcome(r)]++);
    $("#sheet").innerHTML = `<div class="grab"></div><div class="bar-top"><div><b style="font-size:17px">Transcripts</b><div class="muted">${esc(batch.title)} · ${plural(batch.rows.length, "student")}</div></div><span style="display:flex;gap:8px;align-items:center"><button class="btn small" id="tBack">‹ Results emails</button>${closeBtn}</span></div>
      <div class="trlayout">
        <div class="card form trset">
          ${aptosInstalled() ? "" : `<div class="note warn" id="tFont" style="margin:0 0 8px;font-size:12.5px"><b>Aptos font is not installed on this computer.</b> The Word template uses Aptos, so the PDFs will use a similar font until it is installed. Download "Microsoft Aptos Fonts" free from the Microsoft website, install all the files, then reopen the browser.</div>`}
          <small class="k" style="margin:0 0 4px">Set for this exam</small>
          <div class="field"><label>Letter date</label><input class="inp" type="date" data-s="date" value="${esc(S.date)}"></div>
          <div class="field stack"><label>Heading line 2</label><input class="inp" data-s="examName" value="${esc(S.examName)}" placeholder="ANALYST LEVEL II – (ENGLISH MEDIUM) 2025/B1"></div>
          <div class="field stack"><label>Heading line 3</label><input class="inp" data-s="examMonth" value="${esc(S.examMonth)}" placeholder="EXAMINATION - AUGUST 2026"></div>
          <div class="field stack"><label>"…examination held in"</label><input class="inp" data-s="heldIn" value="${esc(S.heldIn)}" placeholder="August 2026"></div>
          <div class="field stack"><label>Level name (in the email)</label><input class="inp" data-s="levelName" value="${esc(S.levelName)}" placeholder="Analyst Level II"></div>
          <small class="k" style="margin:10px 0 4px">Paper</small>
          <div class="muted" style="font-size:12.5px;margin:6px 0 2px">Print the PDFs on the CIT letterhead — no logo is added, and the text stays clear of the printed header and footer. The preview shows it on the letterhead.</div>
          <div class="field"><label>Date block starts at (mm from top)</label><input class="inp" type="number" min="40" max="90" step="1" data-s="topMm" value="${esc(S.topMm)}" style="max-width:90px"></div>
          <div class="field"><label>Bottom space (mm)</label><input class="inp" type="number" min="15" max="60" step="1" data-s="bottomMm" value="${esc(S.bottomMm)}" style="max-width:90px"></div>
          <div class="muted" style="font-size:12px">Do a test print first; if your printer shifts the page, move it down a few mm.</div>
          <details class="mprev"><summary>More wording (venue, notes, signature)</summary>
            <div class="field stack"><label>Venue</label><input class="inp" data-s="venue" value="${esc(S.venue)}"></div>
            <div class="field stack"><label>Pass mark note</label><input class="inp" data-s="passMark" value="${esc(S.passMark)}"></div>
            <div class="field stack"><label>Line for Completed</label><textarea rows="2" data-s="lineCompleted">${esc(S.lineCompleted)}</textarea></div>
            <div class="field stack"><label>Line for Re-Referred</label><textarea rows="2" data-s="lineReReferred">${esc(S.lineReReferred)}</textarea></div>
            <div class="field stack"><label>Line for Referred</label><textarea rows="2" data-s="lineReferred">${esc(S.lineReferred)}</textarea></div>
            <div class="field stack"><label>Line for Fail</label><textarea rows="2" data-s="lineFailed">${esc(S.lineFailed)}</textarea></div>
            <div class="field stack"><label>Line for Absent</label><textarea rows="2" data-s="lineAbsent">${esc(S.lineAbsent)}</textarea></div>
            <div class="field stack"><label>Notice</label><textarea rows="4" data-s="notice">${esc(S.notice)}</textarea></div>
            <div class="field stack"><label>Signed by</label><input class="inp" data-s="signName" value="${esc(S.signName)}"></div>
            <div class="field stack"><label>Title</label><input class="inp" data-s="signTitle" value="${esc(S.signTitle)}"></div>
            <div class="field stack"><label>Organisation</label><input class="inp" data-s="signOrg" value="${esc(S.signOrg)}"></div>
            <button class="link" id="tReset">Back to the standard wording</button>
          </details>
        </div>
        <div class="trprev"><div class="muted" style="font-size:12.5px;margin-bottom:6px">Preview · ${esc(batch.rows.find(r => r.id === preview)?.name || "")}</div><div class="paperwrap" id="tPrev"></div></div>
      </div>
      <div class="sendhow" style="margin-top:12px"><small class="k" style="margin:0 0 6px">How to email</small>
        <div class="seg" id="tMode">${ATTACH_MODES().map(([kk, [t]]) => `<button data-m="${kk}" class="${kk === mode() ? "on" : ""}" ${kk === "auto" && !canAuto() ? "disabled" : ""}>${t}${kk === "auto" && !canAuto() ? " · not set up" : ""}</button>`).join("")}</div>
        <div class="muted" style="font-size:13px;margin-top:6px">${mode() === "outlook" ? "<b>The PDF is attached for you.</b> Each student gets a ready email (designed, with their transcript PDF attached). Open the downloaded email file — Outlook shows it ready to send — and press Send. Works with the classic Outlook desktop app."
          : mode() === "mailto" ? `<span class="danger"><b>An email link can't attach files</b></span> — this is a browser limit. The PDF downloads and you drag it into the email yourself. To have the PDF attached automatically, choose <b>Open in Outlook</b>${canAuto() ? " or <b>Send automatically</b>" : ""}.`
          : "<b>The PDF is attached for you</b> and the email is sent straight away from the Microsoft 365 mailbox."}</div></div>
      <div class="sbtools">
        <div class="seg" id="tSeg">${[["all", "All", batch.rows.length], ["completed", "Completed", k.completed], ["referred", "Referred / Fail", k.referred], ["absent", "Absent", k.absent], ["todo", "Not emailed", todo], ["done", "Emailed", done]].map(([kk, t, n]) => `<button data-f="${kk}" class="${kk === filter ? "on" : ""}">${t} <span class="muted">${n}</span></button>`).join("")}</div>
        <div class="search dsearch"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="tQ" type="search" placeholder="Search name, student no, index or email" value="${esc(q)}"></div>
      </div>
      <div class="sgrid" id="tGrid">${list.map(box).join("") || `<div class="card empty dg-full">No students here.</div>`}</div>
      <div id="tLog"></div>
      <div class="actions sendbar"><span class="muted">Each student gets only their own transcript.</span><span style="flex:1"></span>
        <button class="btn" id="tZip">Download all (${batch.rows.length})</button>
        <button class="btn primary" id="tAll" ${todo && mode() !== "mailto" && !(mode() === "auto" && !canAuto()) ? "" : "disabled"}>${mode() === "outlook" ? "Make Outlook emails for" : mode() === "mailto" ? "Open email for" : "Email"} all ${todo}</button></div>`;
    $("#sheet").dataset.mode = "transcripts";
    drawPreview();
    $$("#sheet [data-s]").forEach(el => el.oninput = el.onchange = () => { S[el.dataset.s] = el.type === "checkbox" ? el.checked : el.value; saveSoon(); drawPreview(); });
    $("#tReset").onclick = () => {   // wording back to standard; keeps the date, exam name, month, held in and level
      const d = TR.defaults(batch);
      for (const k of ["venue", "passMark", "lineCompleted", "lineReReferred", "lineReferred", "lineFailed", "lineAbsent", "notice", "signName", "signTitle", "signOrg", "letterhead", "topMm", "bottomMm"]) S[k] = d[k];
      save(); redraw(); toast("Standard wording restored");
    };
    $("#tBack").onclick = () => openResultMails(batch);
    $("#tMode").onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b || b.disabled) return; DB.settings.sendMode = b.dataset.m; save(); redraw(); };
    $("#tSeg").onclick = ev => { const b = ev.target.closest("[data-f]"); if (b) { filter = b.dataset.f; redraw(); } };
    $("#tQ").oninput = ev => { q = ev.target.value; const pos = ev.target.selectionStart; redraw(); const i = $("#tQ"); i.focus(); i.setSelectionRange(pos, pos); };
    $("#tZip").onclick = () => downloadAllTranscripts(batch);
    $("#tAll").onclick = () => runAll();
    $$("#tGrid .rbox").forEach(el => el.onclick = ev => {
      const btn = ev.target.closest("[data-a]"); if (!btn) return;
      const r = batch.rows.find(x => x.id === el.dataset.r); if (!r) return;
      if (btn.dataset.a === "view") { preview = r.id; drawPreview(); $("#tPrev").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      if (btn.dataset.a === "pdf") return (async () => { busy(true); try { download(TR.fileName(r), await trPdf(batch, r)); toast("Transcript downloaded"); } catch (e) { toast("PDF failed: " + e.message); } finally { busy(false); } })();
      if (btn.dataset.a === "send") return one(r, true);
    });
  };
  const drawPreview = () => {
    const box = $("#tPrev"); if (!box) return;
    const r = batch.rows.find(x => x.id === preview) || batch.rows[0]; if (!r) return;
    const z = Math.min(1, (box.clientWidth - 8) / 794);
    box.innerHTML = `<div style="zoom:${z}">${TR.page(batch, r, { ...trSettings(batch), preview: true })}</div>`;   // letterhead shown behind — preview only
    const lab = box.previousElementSibling; if (lab) lab.textContent = `Preview · ${r.name}`;
  };
  const redraw = () => { const sh = $("#sheet"), top = sh.scrollTop, log = $("#tLog")?.innerHTML || ""; draw(); $("#tLog").innerHTML = log; sh.scrollTop = top; };
  const one = async (r, single) => {
    if (!RM.isEmail(r.email)) return toast("This student has no valid email");
    if (single && mode() === "auto" && SERVER?.mode !== "test" && !confirm(`Email the transcript to ${r.name} (${r.email})?`)) return false;
    busyIds.add(r.id); if (single) redraw();
    let ok = true;
    try {
      const how = await deliverTranscript(batch, r, mode());
      r.tr = { at: Date.now(), mode: how };
      if (single) toast(how === "outlook" ? `Outlook email for ${r.name} downloaded (PDF attached) — open it and press Send` : how === "mailto" ? `Email opened for ${r.name} — drag “${TR.fileName(r)}” from Downloads into it` : `Transcript sent to ${r.name}`);
    } catch (e) { ok = false; toast("Failed: " + e.message); }
    busyIds.delete(r.id); save();
    if (single && $("#sheet").dataset.mode === "transcripts") redraw();
    return ok;
  };
  let running = false;
  const runAll = async () => {
    const todo = batch.rows.filter(r => !r.tr?.at && RM.isEmail(r.email));
    if (!todo.length || running) return;
    if (mode() === "outlook" && !confirm(`Make ${todo.length} Outlook emails, each with the transcript attached? Each one downloads as a file — open it in Outlook and press Send. If the browser asks to download multiple files, choose Allow.`)) return;
    if (mode() === "auto" && SERVER?.mode !== "test" && !confirm(`Email ${todo.length} transcripts now? Each student gets only their own.`)) return;
    running = true; let stop = false, done = 0, bad = 0;
    $("#tLog").innerHTML = `<div class="card sendbox"><div class="sendtop"><b id="tT">${mode() === "auto" ? "Sending…" : "Making emails…"}</b><button class="link danger" id="tStop">Stop</button></div><div class="rvprog"><i id="tBar"></i></div></div>`;
    $("#tStop").onclick = () => { stop = true; }; $("#tAll").disabled = true;
    for (const r of todo) {
      if (stop || $("#sheet").dataset.mode !== "transcripts") break;
      if (!(await one(r, false))) bad++; done++;
      if ($("#tBar")) $("#tBar").style.width = (100 * done / todo.length) + "%";
      const el = $(`#tGrid .rbox[data-r="${CSS.escape(r.id)}"]`); if (el) el.outerHTML = box(r);
      await new Promise(ok => setTimeout(ok, mode() === "auto" && SERVER?.site === "vercel" ? 2100 : 350));
    }
    running = false;
    const did = mode() === "outlook" ? "Outlook emails made — open each and press Send" : mode() === "auto" ? "sent" : "done";
    if ($("#tT")) { $("#tT").textContent = `${done - bad} ${did}${bad ? ` · ${bad} failed` : ""}${done < todo.length ? ` · ${todo.length - done} not done (stopped)` : ""}`; $("#tStop")?.remove(); }
    setTimeout(() => { if ($("#sheet").dataset.mode === "transcripts") redraw(); }, 600);
  };
  checkServer().then(() => { if (!$("#sheet").classList.contains("on")) openSheet(""); $("#sheet").classList.add("wide"); draw(); });
}

/* Download all → one ZIP (or separate files), one PDF per student named by student number */
async function downloadAllTranscripts(batch, how) {
  const list = batch.rows;
  if (!how) {
    const keep = $("#sheet").innerHTML;
    openSheet(`<div class="bar-top"><b style="font-size:17px">Download all transcripts</b>${closeBtn}</div>
      <p class="muted" style="margin-top:0">${plural(list.length, "student")} · one PDF each, named by student number (e.g. <b>${esc(TR.fileName(list[0] || {}))}</b>).</p>
      <div class="typecards">
        <button class="typecard on" data-m="zip"><span class="ic" style="background:var(--purple)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M12 4v4M12 10v2M12 14v2"/></svg></span><b>One ZIP file</b><span>Open it and every student has their own transcript PDF inside.</span></button>
        <button class="typecard" data-m="files"><span class="ic" style="background:var(--blue)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 13h7M9 17h7"/></svg></span><b>Separate PDF files</b><span>Saved straight to Downloads. If the browser asks “download multiple files”, choose <b>Allow</b>.</span></button>
        <button class="typecard" data-m="one"><span class="ic" style="background:var(--green)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 9h7M9 13h7M9 17h7"/></svg></span><b>All in one PDF</b><span>One PDF with every student's transcript, one page each — easy to print in one go on the letterhead.</span></button>
      </div>
      <div class="actions" style="justify-content:space-between"><button class="btn" id="dBack">‹ Back</button><button class="btn primary" id="dGo">Download ZIP (${plural(list.length, "PDF")})</button></div>`);
    let m = "zip";
    $("#sheet .typecards").onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b) return; m = b.dataset.m; $$("#sheet .typecard").forEach(x => x.classList.toggle("on", x === b)); $("#dGo").textContent = m === "zip" ? `Download ZIP (${plural(list.length, "PDF")})` : m === "one" ? `Download one PDF (${plural(list.length, "page")})` : `Download ${plural(list.length, "PDF")}`; };
    $("#dBack").onclick = () => openTranscripts(batch);
    $("#dGo").onclick = () => downloadAllTranscripts(batch, m);
    return;
  }
  let stop = false;
  openSheet(`<div class="bar-top"><b style="font-size:17px">Download all transcripts</b>${closeBtn}</div>
    <div class="card sendbox"><div class="sendtop"><b id="zT">Preparing…</b><button class="link danger" id="zStop">Stop</button></div><div class="rvprog"><i id="zBar"></i></div></div>
    <div class="actions"><button class="btn" id="dBack">‹ Back to transcripts</button></div>`);
  $("#zStop").onclick = () => { stop = true; };
  $("#dBack").onclick = () => openTranscripts(batch);
  try {
    let zip = null; if (how === "zip") { await loadLib("jszip"); zip = new window.JSZip(); }
    let one = null; if (how === "one") { await Promise.all([loadLib("html2canvas"), loadLib("jspdf")]); one = { doc: new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true }), count: 0 }; }
    const used = new Set(); let done = 0, bad = 0;
    for (const r of list) {
      if (stop || !$("#sheet").classList.contains("on")) break;
      let name = TR.fileName(r), n = 2; while (used.has(name.toLowerCase())) name = TR.fileName(r).replace(/\.pdf$/i, ` (${n++}).pdf`); used.add(name.toLowerCase());
      $("#zT").textContent = `Making ${done + 1} of ${list.length} · ${name}`;
      try { if (one) await pagesToPdf(trPages(batch, r), one); else { const pdf = await trPdf(batch, r); if (zip) zip.file(name, pdf); else { download(name, pdf); await new Promise(ok => setTimeout(ok, 350)); } } }
      catch (e) { bad++; if (/load the PDF tools/.test(e.message)) { $("#zT").textContent = e.message; return; } }
      done++; $("#zBar").style.width = (100 * done / list.length) + "%";
    }
    if (one && one.count) { $("#zT").textContent = "Saving the PDF…"; download(`Transcripts - ${String(batch.title).slice(0, 80)} - all ${one.count}.pdf`, one.doc.output("blob")); }
    if (zip) { $("#zT").textContent = "Packing the ZIP…"; download(`Transcripts - ${String(batch.title).slice(0, 80)}.zip`, await zip.generateAsync({ type: "blob", compression: "STORE" })); }
    $("#zT").textContent = `${zip ? "Downloaded a ZIP with" : one ? "Downloaded one PDF with" : "Saved"} ${plural(done - bad, "transcript")}${bad ? ` · ${bad} failed` : ""}${done < list.length ? ` · ${list.length - done} skipped` : ""}`;
    $("#zStop")?.remove();
  } catch (e) { $("#zT").textContent = e.message; }
}
