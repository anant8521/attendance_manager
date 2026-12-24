/* =========================================================
   SEMESTER FOLDERS — the Admin's place to freeze / unfreeze semesters.

   Each session (e.g. 2024-27) has six folders, 1st–6th Semester.
   • Freeze a finished semester  -> it disappears from every screen
     (attendance, students, registers, history, reports, results, timetable,
     the student portal). Nothing is deleted.
   • The next semester's folder is created automatically when the one before
     it is frozen (freezing 5th creates the 6th).
   • A frozen semester can only be chosen again after it is unfrozen here.
   This page is the only place frozen semesters are listed.
========================================================= */
function freezeSemester(n){
  const f = semFolders(), now = Date.now();
  f[n] = { ...(f[n] || {}), status:"frozen", frozenAt:now, updatedAt:now };
  let created = 0;
  if(n < 6 && !f[n+1]){
    f[n+1] = { status:"active", createdAt:now, updatedAt:now };       // the next folder opens by itself
    created = n + 1;
  }
  state.viewSem = null; state.editingRecord = null; state.registerSubject = null; state.page = 1;
  if(created) startNextSemester(created);                              // archives older subjects, saves
  else saveDB(DB, {immediate:true});
  addLog(`${ordinalSuffix(n)} Semester frozen${created ? ` — ${ordinalSuffix(created)} Semester folder created` : ""}`);
  loadOrResetMarksForSession();
  return created;
}
function unfreezeSemester(n){
  const f = semFolders(), now = Date.now();
  f[n] = { ...(f[n] || {}), status:"active", unfrozenAt:now, updatedAt:now };
  state.viewSem = null; state.editingRecord = null;
  saveDB(DB, {immediate:true});
  addLog(`${ordinalSuffix(n)} Semester unfrozen`);
  loadOrResetMarksForSession();
}

function noSemesterHtml(){
  return `<div class="panel" style="padding:28px;text-align:center;">
    <div style="font-size:34px;">🔒</div>
    <h3 style="margin:8px 0;">No semester is open</h3>
    <p class="sub">Every semester of this session is frozen.${isHod() ? " Unfreeze one in Semester Folders to continue." : " Please ask the Admin."}</p>
    ${isHod() ? `<button type="button" class="btn btn-primary" id="goSemFolders">🗂️ Open Semester Folders</button>` : ""}
  </div>`;
}

function renderSemFolders(){
  const f = semFolders(), cur = anySemesterOpen() ? currentSemester() : 0;
  const card = n => {
    const x = f[n];
    let tone, badge, body, btn;
    if(x && x.status === "frozen"){
      tone = "background:var(--surface-2);"; badge = acChip("🔒 Frozen","muted");
      body = `<div class="sub" style="text-align:left;margin:6px 0 10px;">Hidden everywhere until unfrozen.</div>`;
      btn = `<button type="button" class="btn btn-sm" data-sf-unfreeze="${n}">🔓 Unfreeze</button>`;
    } else if(x){
      tone = "border-color:#22a05a;"; badge = acChip(n===cur ? "📂 Open · current" : "📂 Open", "ok");
      body = `<div class="sub" style="text-align:left;margin:6px 0 10px;">${DB.students.filter(s=>inSemRoster(s,n)).length} students · ${sessionsOfSemester(n).length} classes</div>`;
      btn = `<button type="button" class="btn btn-sm btn-primary" data-sf-freeze="${n}">❄️ Freeze</button>`;
    } else {
      tone = "opacity:.65;"; badge = acChip("📁 Not started","muted");
      body = `<div class="sub" style="text-align:left;margin:6px 0 10px;">Created automatically when the ${ordinalSuffix(n-1)} Semester is frozen.</div>`;
      btn = `<button type="button" class="btn btn-sm" disabled>Locked</button>`;
    }
    return `<div class="card" style="padding:14px;border:1px solid var(--border);border-radius:14px;${tone}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><h3 style="margin:0;">${ordinalSuffix(n)} Semester</h3>${badge}</div>${body}${btn}</div>`;
  };
  return `
  <div class="section-title"><h2>🗂️ Semester Folders</h2></div>
  <div class="note-strip" style="margin-top:0;">🎓 <span>Session <b>${escapeHtml(activeBatchInfo().name)}</b> — six folders, one for each semester. Freeze a finished semester to hide it everywhere. The next folder opens by itself.</span></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:14px;">
    ${[1,2,3,4,5,6].map(card).join("")}
  </div>
  <p class="sub" style="text-align:left;margin-top:14px;">To work on another session (for example 2025-28), switch session from Settings → Sessions or the login screen.</p>`;
}

function bindSemFolders(){
  document.querySelectorAll("[data-sf-freeze]").forEach(b=> b.onclick = async ()=>{
    const n = Number(b.dataset.sfFreeze), f = semFolders(), next = n < 6 && !f[n+1];
    const ok = await confirmModal({ title:`Freeze ${ordinalSuffix(n)} Semester?`,
      message:`The ${ordinalSuffix(n)} Semester will be hidden everywhere (attendance, students, registers, history, reports, results, timetable and the student portal). Nothing is deleted. ${next ? `The ${ordinalSuffix(n+1)} Semester folder is created automatically. ` : ""}${n===6 ? "This is the last semester. " : ""}A backup file downloads first.`,
      confirmText:"Freeze" });
    if(!ok) return;
    downloadFile(`backup-before-freeze-${n}-sem-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(DB, null, 2));
    const created = freezeSemester(n);
    toast(created ? `${ordinalSuffix(n)} Semester frozen. ${ordinalSuffix(created)} Semester is open.` : `${ordinalSuffix(n)} Semester frozen`, "success");
    render();
  });
  document.querySelectorAll("[data-sf-unfreeze]").forEach(b=> b.onclick = async ()=>{
    const n = Number(b.dataset.sfUnfreeze);
    const ok = await confirmModal({ title:`Unfreeze ${ordinalSuffix(n)} Semester?`, message:`The ${ordinalSuffix(n)} Semester will appear again on every screen and can be chosen.`, confirmText:"Unfreeze" });
    if(!ok) return;
    unfreezeSemester(n); toast(`${ordinalSuffix(n)} Semester unfrozen`, "success"); render();
  });
}
