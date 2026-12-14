/* CIT Student Hub — Exam check (Dec 2026). At the exam door staff scan a student's QR card (or type the student no)
   and see only two things, from Xero: is the COURSE FEE fully paid, and is this year's STUDENT RENEWAL paid.
   Xero accounts (from CITSL's invoices): course fee 884–887, student renewal 889 (and 221).
   The QR opens  <this site>/?check=<student no>  — the site's staff login protects it. Nothing is written to Xero. */
"use strict";
const EC_COURSE = ["884", "885", "886", "887"], EC_RENEW = ["889", "221"];
const ecCanon = s => String(s || "").toUpperCase().replace(/\s+/g, "").replace(/[\\\-–.]/g, "/").replace(/\/+/g, "/")
  .split("/").map((p, i, a) => i === a.length - 1 && /^\d+$/.test(p) ? String(+p) : p).join("/");
const ecKind = inv => {
  const acc = inv.accounts || [];
  if (acc.some(a => EC_RENEW.includes(a))) return "renewal";
  if (acc.some(a => EC_COURSE.includes(a))) return "course";
  if (acc.length) return "other";
  const t = (inv.lines || []).join(" ").toLowerCase();   // older synced copies have no account codes: go by the wording
  if (/renew/.test(t)) return "renewal";
  if (/c[ou]+[rs]+e\s*fee|^(application|analyst|advisory) level/.test(t) && !/exam/.test(t)) return "course";
  return "other";
};
const ecYear = inv => { const m = (inv.lines || []).join(" ").match(/\b(20\d\d)\b/); return m ? +m[1] : +String(inv.date || "").slice(0, 4); };
let _ecPaid = null;

/* the two answers for one student */
function examStatus(sidInput) {
  const key = ecCanon(sidInput), year = new Date().getFullYear();
  const st = DB.students.find(s => ecCanon(s.id) === key || (s.index_nos || []).some(i => ecCanon(i) === key)) || null;
  const sid = st ? st.id : String(sidInput || "").trim();
  const F = typeof finIndex === "function" ? finIndex() : null;
  const unpaid = F ? ((F.byKey.get("student:" + sid) || {}).invoices || []) : [];
  const X = DB.xero || {};
  const sig = `${X.syncedAt}|${DB.students.length}`;
  if (_ecPaid?.sig !== sig) {
    const ms = typeof MEMBERS === "function" ? MEMBERS() : [];
    _ecPaid = { sig, ...XeroCore.summarize(X.paidRenewals || [], { students: DB.students, members: ms }) };
  }
  const paid = ((_ecPaid.byKey.get("student:" + sid) || {}).invoices || []);
  const course = unpaid.filter(i => ecKind(i) === "course");
  // renewal is up to date when no renewal invoice is unpaid (renewals are invoiced per year, e.g. "Student Renewal 2025")
  const renUnpaid = unpaid.filter(i => ecKind(i) === "renewal"), renPaid = paid.filter(i => ecKind(i) === "renewal");
  const sum = xs => xs.reduce((a, i) => a + (+i.due || 0), 0);
  const years = xs => [...new Set(xs.map(ecYear).filter(Boolean))].sort();
  return {
    found: !!st, sid, name: st ? st.name : "", year, synced: X.syncedAt || 0, hasXero: !!X.invoices, hasPaidList: Array.isArray(X.paidRenewals),
    course: course.length ? { ok: false, due: sum(course) } : { ok: true },
    renewal: renUnpaid.length ? { ok: false, due: sum(renUnpaid), years: years(renUnpaid) }
      : renPaid.length ? { ok: true, latest: years(renPaid).pop() }
      : { ok: null },   // no renewal invoice for this student in Xero
  };
}

function renderExamCheck(q) {
  const box = $("#v-chk"); box.classList.remove("hide");
  const X = DB.xero;
  box.innerHTML = `
    <div class="titlebar"><h1>Exam check</h1></div>
    <p class="sub">Course fee and student renewal only, from Xero${X ? ` · synced ${ago(X.syncedAt)}` : ""}. Scan the student's QR card, or type the student number.</p>
    <form class="search" id="ecForm" style="margin-bottom:12px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="ecq" type="search" placeholder="Student no. (e.g. 2026/02/4033)" value="${esc(q || "")}" autocomplete="off"></form>
    <div id="ecOut"></div>
    <div class="card" style="margin-top:18px;padding:16px">
      <b style="font-size:15px">QR cards</b>
      <p class="muted" style="margin:4px 0 10px">Print a sheet of QR cards — name, student number and QR. Scanning a card opens this check (staff sign-in needed).</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <select class="inp" id="ecSrc" style="max-width:340px">
          ${(DB.exams || []).filter(e => e.candidates?.length).map(e => `<option value="e:${esc(e.id)}">${esc(e.heading || e.level)} · ${e.candidates.length}</option>`).join("")}
          <option value="all">All students · ${DB.students.length}</option>
        </select>
        <button class="btn small primary" id="ecPrint">Make QR sheet</button>
      </div>
    </div>`;
  const run = () => {
    const v = $("#ecq").value.trim();
    if (!v) { $("#ecOut").innerHTML = ""; return; }
    if (!DB.xero) { $("#ecOut").innerHTML = `<div class="card empty">Loading Xero data…</div>`; return ecLoad().then(() => currentTab === "chk" && run()); }
    const r = examStatus(v);
    const fmt = n => "LKR " + Math.round(n).toLocaleString("en-LK");
    const line = (ok, label, good, bad) => `<div style="display:flex;align-items:center;gap:14px;padding:14px 4px;border-top:1px solid var(--line, #e5e7eb)">
        <span style="flex-shrink:0;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:24px;font-weight:800;color:#fff;background:${ok === true ? "#16a34a" : ok === false ? "#dc2626" : "#d97706"}">${ok === true ? "✓" : ok === false ? "✕" : "?"}</span>
        <span><b style="font-size:17px;display:block">${label}</b><span style="font-size:15px">${ok === true ? good : bad}</span></span></div>`;
    $("#ecOut").innerHTML = `<div class="card" style="padding:16px 18px">
      <div style="font-size:19px;font-weight:700">${esc(r.name || "Student not in records")}</div>
      <div class="muted" style="margin-bottom:6px">${esc(r.sid)}${r.found ? "" : " · check the number"}</div>
      ${line(r.course.ok, "Course fee", "Fully paid", `Not fully paid · <b>${fmt(r.course.due || 0)}</b> due`)}
      ${line(r.renewal.ok, "Student renewal", `Up to date${r.renewal.latest ? ` · latest paid ${r.renewal.latest}` : ""}`,
        r.renewal.ok === false ? `Not paid${r.renewal.years?.length ? ` (${r.renewal.years.join(", ")})` : ""} · <b>${fmt(r.renewal.due)}</b> due` : "No renewal invoice in Xero — check with Accounts")}
      ${r.hasPaidList ? "" : `<p class="muted" style="margin:10px 0 0;font-size:12.5px">Press <b>Sync Xero</b> on the Finance page once, so paid renewals are included.</p>`}
    </div>`;
  };
  $("#ecForm").onsubmit = ev => { ev.preventDefault(); run(); };
  $("#ecq").onchange = run;
  $("#ecPrint").onclick = () => ecPrintCards($("#ecSrc").value);
  if (q) run();
  else if (matchMedia("(pointer:fine)").matches) setTimeout(() => $("#ecq")?.focus({ preventScroll: true }), 60);
}

/* a phone that has never opened Finance has no Xero copy yet: fetch it once */
async function ecLoad() {
  try { const r = await fetch("/api/xero/outstanding", { cache: "no-store" }); if (r.ok) { DB.xero = await r.json(); if (typeof _finIdx !== "undefined") _finIdx = null; save(); } } catch { }
}

/* printable QR cards (A4, 3 × 6 per page) */
function ecLoadQR() {
  return window.qrcode ? Promise.resolve() : new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
    s.onload = ok; s.onerror = () => bad(new Error("Couldn't load the QR maker — check the internet connection")); document.head.appendChild(s);
  });
}
async function ecPrintCards(src) {
  let people;
  if (src === "all") people = DB.students.map(s => ({ sid: s.id, name: s.name }));
  else { const e = (DB.exams || []).find(x => "e:" + x.id === src); people = (e?.candidates || []).filter(c => c.sid).map(c => ({ sid: c.sid, name: c.name })); }
  if (!people.length) return toast("No students with a student number in this list");
  try { await ecLoadQR(); } catch (err) { return toast(err.message); }
  // always the online site, so cards printed from the office app (localhost) still work on staff phones
  const base = (/\.vercel\.app$/.test(location.hostname) ? location.origin : "https://cit-student-hub.vercel.app") + "/?check=";
  const card = p => {
    const qr = qrcode(0, "M"); qr.addData(base + encodeURIComponent(p.sid)); qr.make();
    return `<div class="c"><div class="q">${qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true })}</div><div class="t"><b>${esc(p.name || "")}</b><span>${esc(p.sid)}</span><i>Chartered Institute of Taxation of Sri Lanka</i></div></div>`;
  };
  const w = window.open("", "_blank");
  if (!w) return toast("Allow pop-ups for this site to open the QR sheet");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>QR cards · ${people.length}</title><style>
    @page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}
    .bar{padding:10px;display:flex;gap:10px;align-items:center}.bar button{padding:8px 16px;border-radius:999px;border:0;background:#0b4aa2;color:#fff;font-weight:bold;cursor:pointer}
    .g{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}
    .c{border:1px dashed #9ca3af;border-radius:3mm;padding:3mm;display:flex;gap:3mm;align-items:center;height:42mm;break-inside:avoid}
    .q{flex-shrink:0;width:30mm;height:30mm}.q svg{width:100%;height:100%}
    .t{min-width:0;font-size:9.5pt;line-height:1.3}.t b{display:block;font-size:10pt;word-break:break-word}.t span{display:block;font-weight:bold;color:#0b4aa2;margin-top:1mm}
    .t i{display:block;font-style:normal;color:#6b7280;font-size:7pt;margin-top:2mm}
    @media print{.bar{display:none}}</style></head><body>
    <div class="bar"><button onclick="print()">Print</button><span>${people.length} cards · cut along the dashed lines</span></div>
    <div class="g">${people.map(card).join("")}</div></body></html>`);
  w.document.close();
}

/* navigation: its own tab, and ?check=<student no> (from a QR card) opens it straight away */
const EC_IC = '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="m8 12 3 3 5-6"/>';
$("main")?.insertAdjacentHTML("beforeend", `<section id="v-chk" class="view hide"></section>`);
$('#sidebar .sb-nav [data-tab="out"]')?.insertAdjacentHTML("afterend", `<button data-tab="chk"><span class="sb-ic" style="--c:#16a34a"><svg viewBox="0 0 24 24">${EC_IC}</svg></span>Exam check</button>`);
$('.tabbar [data-tab="out"]')?.insertAdjacentHTML("afterend", `<button data-tab="chk"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${EC_IC}</svg>Check</button>`);
const _tabC = tab;
tab = function (name, q) {
  if (name !== "chk") { $("#v-chk").classList.add("hide"); return _tabC(name); }
  for (const v of $$("main > .view")) v.classList.toggle("hide", v.id !== "v-chk");
  currentTab = "chk";
  $$(".tabbar button, #sidebar .sb-nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === "chk")); moveGlider();
  scrollTo({ top: 0 }); try { sessionStorage.setItem("tab", "chk"); } catch { }
  renderExamCheck(q);
};
$$(".tabbar button, #sidebar .sb-nav button").forEach(b => b.onclick = () => tab(b.dataset.tab));
// opened from a QR card: the app's start-up opens the saved tab, so point it at this one and hand over the number
let EC_PENDING = new URLSearchParams(location.search).get("check") || "";
if (EC_PENDING) {
  try { sessionStorage.setItem("tab", "chk"); } catch { }
  history.replaceState(null, "", location.pathname);
  const _rec = renderExamCheck;
  renderExamCheck = function (q) {
    if (!q && EC_PENDING) { q = EC_PENDING; EC_PENDING = ""; if (!DB.xero?.paidRenewals) { _rec(q); return ecLoad().then(() => currentTab === "chk" && _rec(q)); } }
    return _rec(q);
  };
}
