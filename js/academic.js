/* =========================================================
   ACADEMIC MODULE — enrollment rounds, academic status, carry papers and
   the 75% attendance eligibility check (SBTE Bihar DER 2023).

   Built on the app's existing database (DB). It only ADDS records
   (DB.enrollments, DB.carryPapers, a few student fields); nothing that
   already exists is changed, and attendance is never tied to enrollment,
   so provisional attendance is never lost or marked absent.
========================================================= */
const ACADEMIC_STATUSES = [
  "Regular", "Repeater", "Promoted with Carry Papers", "Supplementary Candidate",
  "Compartmental Candidate", "Semester Not Eligible", "Passed / Completed",
  "Academic Break", "Discontinued"
];

function minAttendance(){ return Number(DB.settings.minAttendance) || 75; }   // DER 2023, Rule 6.3
function acToday(){ return new Date().toISOString().slice(0,10); }
function acChip(text, kind){
  const c = { ok:["rgba(34,160,90,.14)","#168a4a"], warn:["rgba(244,168,37,.2)","#a8680a"], bad:["rgba(225,70,70,.14)","#c23030"] }[kind] || ["var(--surface-2)","var(--text-dim)"];
  return `<span style="display:inline-block;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:600;background:${c[0]};color:${c[1]};">${escapeHtml(text)}</span>`;
}
function acRoster(){
  return activeStudents().slice().sort((a,b)=> String(a.rollNo).localeCompare(String(b.rollNo), undefined, {numeric:true}));
}

/* ---------- enrollment records (round 1 and round 2 are separate records) ---------- */
function enrollmentOf(sid, sem, round){
  return (DB.enrollments||[]).find(e => !e.deleted && e.studentId===sid && Number(e.semester)===sem && e.round===round) || null;
}
function enrollmentLabel(st, sem){
  if(enrollmentOf(st.id, sem, 2)) return { text:"Enrolled – Second Round", kind:"ok" };
  if(enrollmentOf(st.id, sem, 1)) return { text:"Enrolled – First Round", kind:"ok" };
  const s = st.academicStatus || "Regular";
  if(s === "Semester Not Eligible" || s === "Supplementary Candidate") return { text:"Not Eligible – Awaiting Supplementary Result", kind:"warn" };
  if(s === "Repeater") return { text:"Repeater – Academic Review", kind:"warn" };
  return { text:"Provisional – Awaiting Enrollment", kind:"muted" };
}

/* ---------- carry papers + DER 2023 Rule 7 check (advice only; the Admin decides) ---------- */
function pendingCarry(sid, sems){
  return (DB.carryPapers||[]).filter(c => !c.deleted && c.studentId===sid && c.status!=="Cleared" && sems.includes(Number(c.semester))).length;
}
function derCheck(sid, target){
  const m = [], c12 = pendingCarry(sid,[1,2]), c3 = pendingCarry(sid,[3]), c4 = pendingCarry(sid,[4]), c5 = pendingCarry(sid,[5]);
  if(target === 3 && c12 > 4) m.push(`Sem I–II carry papers ${c12} (max 4) — Rule 7.3.1`);
  if(target === 4){ if(c3 > 2) m.push(`Sem III carry papers ${c3} (max 2) — Rule 7.4.1`); if(c12 > 4) m.push(`Sem I–II carry papers ${c12} (max 4) — Rule 7.4.2`); }
  if(target === 5){
    if(c4 > 2) m.push(`Sem IV carry papers ${c4} (max 2) — Rule 7.5.1`);
    if(c3 > 2) m.push(`Sem III carry papers ${c3} (max 2) — Rule 7.5.2`);
    if(c12 > 0) m.push(`Sem I and II must be fully passed (${c12} pending) — Rule 7.5.4`);
  }
  if(target === 6){ if(c5 > 2) m.push(`Sem V carry papers ${c5} (max 2) — Rule 7.6.1`); if(c4 > 2) m.push(`Sem IV carry papers ${c4} (max 2) — Rule 7.6.2`); }
  return m;
}

function approveEnrollment(sid, sem, round){
  const st = studentById(sid);
  DB.enrollments = DB.enrollments || [];
  DB.enrollments.push({ id:"en"+Date.now()+Math.random().toString(36).slice(2,6), studentId:sid, semester:sem, round,
    status:"Enrolled", date:acToday(), approvedBy:currentUser.fullName, updatedAt:Date.now() });
  addLog(`Enrollment approved (${round===1?"First":"Second"} Round, ${ordinalSuffix(sem)} Sem): ${st.name} (${st.rollNo})`);
}

/* ---------- Excel helper ---------- */
function acExport(filename, rows){
  if(typeof XLSX === "undefined"){ toast("Excel library not loaded","error"); return; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  XLSX.writeFile(wb, filename);
}

/* ---------- page ---------- */
function renderAcademic(){
  const tab = state.acTab || "enroll";
  const tabs = [["enroll","📝 Enrollment"],["carry","📌 Carry Papers"],["eligibility","⚠️ Attendance Eligibility"]];
  return `
  <div class="section-title"><h2>🎓 Enrollment & Academic Status</h2></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
    ${tabs.map(([id,l])=>`<button type="button" class="btn ${tab===id?"btn-gold":""}" data-ac-tab="${id}">${l}</button>`).join("")}
  </div>
  ${tab==="carry" ? acCarryHtml() : tab==="eligibility" ? acEligibilityHtml() : acEnrollHtml()}`;
}

// Reasons a student cannot be enrolled yet. Empty list = eligible.
function enrollmentBlockers(st, sem){
  const b = derCheck(st.id, sem).slice(), status = st.academicStatus || "Regular";
  if(["Semester Not Eligible","Supplementary Candidate","Discontinued","Academic Break","Passed / Completed"].includes(status)) b.push(`Status: ${status}`);
  if((DB.results||[]).some(r=>!r.deleted && r.studentId===st.id && Number(r.semester)===sem-1 && !r.verified)) b.push("Previous semester result not verified");
  return b;
}
function enrolledAny(sid, sem){ return enrollmentOf(sid,sem,1) || enrollmentOf(sid,sem,2); }

function acEnrollHtml(){
  const sem = viewSem(), list = acRoster(), round = state.acRound || 1;
  const r1 = list.filter(s=>enrollmentOf(s.id,sem,1)).length, r2 = list.filter(s=>enrollmentOf(s.id,sem,2)).length;
  const eligible = list.filter(s=>!enrolledAny(s.id,sem) && !enrollmentBlockers(s,sem).length);
  const waiting = list.filter(s=>!enrolledAny(s.id,sem)).length;
  return `${typeof calEnrolmentNote === "function" ? calEnrolmentNote() : ""}
  <div class="note-strip" style="margin-top:0;">ℹ️ <span>Add carry papers or import and verify results first. Only <b>eligible</b> students can be approved. Attendance is never affected by enrollment.</span></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:center;">
    <span style="font-size:13px;font-weight:600;">Approving for:</span>
    <button type="button" class="btn btn-sm ${round===1?"btn-gold":""}" data-ac-round="1">Round 1 · after regular result</button>
    <button type="button" class="btn btn-sm ${round===2?"btn-gold":""}" data-ac-round="2">Round 2 · after supplementary result</button>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:center;">
    ${acChip(`${ordinalSuffix(sem)} Sem · ${list.length} students`)} ${acChip(`Round 1: ${r1}`, "ok")} ${acChip(`Round 2: ${r2}`, "ok")} ${acChip(`Waiting: ${waiting}`, waiting?"warn":"muted")}
    <span style="flex:1"></span>
    <button type="button" class="btn btn-sm btn-success" id="acApproveAll" ${eligible.length?"":"disabled"}>✅ Approve all eligible (${eligible.length})</button>
  </div>
  <div class="panel" style="overflow-x:auto;">
    <table class="roster">
      <thead><tr><th>Roll</th><th>Name</th><th>Status</th><th>Enrollment</th><th></th></tr></thead>
      <tbody>${list.map(st=>{
        const lab = enrollmentLabel(st, sem), e = enrolledAny(st.id, sem), blockers = e ? [] : enrollmentBlockers(st, sem);
        const action = e
          ? `<div style="font-size:12.5px;">✅ Round ${e.round} · ${escapeHtml(e.date)}<br><span style="color:var(--text-dim);">${escapeHtml(e.approvedBy||"")}</span> <button type="button" class="btn btn-sm" data-ac-undo="${e.id}" title="Withdraw">↩</button></div>`
          : blockers.length
            ? `<div style="font-size:11.5px;color:#c23030;line-height:1.5;">Not eligible:<br>• ${blockers.map(escapeHtml).join("<br>• ")}</div>`
            : `<button type="button" class="btn btn-sm btn-success" data-ac-enr="${st.id}">Approve</button>`;
        return `<tr>
          <td class="roll-mono">${escapeHtml(st.rollNo)}</td>
          <td class="td-name">${escapeHtml(st.name)}<div style="font-size:11.5px;font-weight:400;color:var(--text-dim);">${escapeHtml(st.academicStatus||"Regular")} · Batch ${escapeHtml(st.admissionBatch||activeBatchInfo().name)}${st.attendingBatch&&st.attendingBatch!==(st.admissionBatch||activeBatchInfo().name)?` → attends ${escapeHtml(st.attendingBatch)}`:""}</div></td>
          <td>${acChip(lab.text, lab.kind)}</td><td>${action}</td>
          <td><button type="button" class="btn btn-sm" data-ac-edit="${st.id}">✏️ Status</button></td></tr>`;
      }).join("") || `<tr><td colspan="5" style="padding:20px;text-align:center;color:var(--text-dim);">No students in this semester.</td></tr>`}</tbody>
    </table>
  </div>`;
}

function acCarryHtml(){
  const ids = new Set(acRoster().map(s=>s.id));
  const list = (DB.carryPapers||[]).filter(c=>!c.deleted && ids.has(c.studentId))
    .sort((a,b)=> (studentById(a.studentId)||{}).rollNo > (studentById(b.studentId)||{}).rollNo ? 1 : -1);
  return `
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
    ${acChip(`${list.filter(c=>c.status!=="Cleared").length} pending`, "warn")} ${acChip(`${list.filter(c=>c.status==="Cleared").length} cleared`, "ok")}
    <span style="flex:1"></span>
    <button type="button" class="btn btn-primary btn-sm" id="acAddCarry">➕ Add Carry Paper</button>
  </div>
  <p class="sub" style="text-align:left;margin:0 0 10px;">A carry paper is kept apart from repeater status. A student with carry papers stays in the higher semester and clears them in Supplementary / Compartmental exams.</p>
  <div class="panel" style="overflow-x:auto;">
    <table class="roster">
      <thead><tr><th>Student</th><th>Paper</th><th>Sem</th><th>Attempts</th><th>Status</th><th></th></tr></thead>
      <tbody>${list.map(c=>{
        const st = studentById(c.studentId) || {name:"?",rollNo:""};
        const att = c.attempts || [];
        return `<tr>
          <td class="td-name">${escapeHtml(st.name)}<div style="font-size:11.5px;font-weight:400;color:var(--text-dim);">Roll ${escapeHtml(st.rollNo)}</div></td>
          <td>${escapeHtml(c.subjectName||"")}<div style="font-size:11.5px;color:var(--text-dim);">${escapeHtml(c.subjectCode||"")} · ${escapeHtml(c.type||"")}</div></td>
          <td>${ordinalSuffix(Number(c.semester))}</td>
          <td style="font-size:12.5px;">${att.length ? att.map(a=>`#${a.no} ${escapeHtml(a.exam)} ${escapeHtml(a.date||"")}: <b>${escapeHtml(a.result)}</b>`).join("<br>") : "—"}${att.length>=6?`<div style="color:#c23030;">⚠️ 6 chances used (Rule 15.2)</div>`:""}</td>
          <td>${c.status==="Cleared" ? acChip("Cleared","ok") : acChip("Pending","warn")}</td>
          <td style="white-space:nowrap;">${c.status!=="Cleared" ? `<button type="button" class="btn btn-sm" data-ac-attempt="${c.id}">📝 Result</button> ` : ""}<button type="button" class="btn btn-sm btn-outline-danger" data-ac-delcarry="${c.id}">🗑️</button></td></tr>`;
      }).join("") || `<tr><td colspan="6" style="padding:20px;text-align:center;color:var(--text-dim);">No carry papers recorded.</td></tr>`}</tbody>
    </table>
  </div>`;
}

// Subjects (this semester) in which each student is under the minimum attendance.
function acShortages(){
  const sem = viewSem(), m = minAttendance();
  const subs = subjectsWithHistory().filter(x=>semOf(x)===sem);
  const rows = [];
  acRoster().forEach(st=>{
    const short = [];
    subs.forEach(sub=>{
      const p = studentPctInSessions(st.id, subjectSessions(sub.code));
      if(p.conducted && (p.present/p.conducted)*100 < m){
        // classes still to attend (in a row) to reach the minimum
        const need = m < 100 ? Math.ceil((m*p.conducted - 100*p.present) / (100 - m)) : 0;
        short.push({ sub, p, need });
      }
    });
    if(short.length) rows.push({ st, short });
  });
  return rows;
}
function acEligibilityHtml(){
  const rows = acShortages(), total = acRoster().length, m = minAttendance();
  return `
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
    ${acChip(`${ordinalSuffix(viewSem())} Sem`)} ${acChip(`${rows.length} of ${total} students below ${m}%`, rows.length?"bad":"ok")}
    <span style="flex:1"></span>
    <label style="font-size:12.5px;">Minimum % <input type="number" id="acMinAtt" min="1" max="100" value="${m}" style="width:64px;" class="field-input"></label>
    <button type="button" class="btn btn-sm" id="acExportShort">📗 Export Excel</button>
  </div>
  <p class="sub" style="text-align:left;margin:0 0 10px;">Each subject is counted on its own. DER 2023 Rule 6.3 asks for at least 75% attendance in every subject to sit the end-semester exam. “Needs” is how many classes in a row the student must attend to reach it.</p>
  ${rows.length ? `<div class="panel" style="overflow-x:auto;"><table class="roster">
    <thead><tr><th>Roll</th><th>Name</th><th>Subjects below ${m}%</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td class="roll-mono">${escapeHtml(r.st.rollNo)}</td><td class="td-name">${escapeHtml(r.st.name)}</td>
      <td style="font-size:12.5px;line-height:1.7;">${r.short.map(x=>`${escapeHtml(x.sub.code)}: <b style="color:#c23030;">${escapeHtml(x.p.pct)}%</b> (${x.p.present}/${x.p.conducted}) · needs ${x.need}`).join("<br>")}</td></tr>`).join("")}</tbody></table></div>`
    : `<div class="panel" style="padding:20px;text-align:center;color:var(--text-dim);">Everyone is at or above ${m}% in every subject so far.</div>`}`;
}

/* ---------- events ---------- */
function bindAcademicEvents(){
  const rerender = ()=>{ saveDB(DB); renderView(); };
  document.querySelectorAll("[data-ac-tab]").forEach(b=> b.onclick = ()=>{ state.acTab = b.dataset.acTab; renderView(); });

  document.querySelectorAll("[data-ac-round]").forEach(b=> b.onclick = ()=>{ state.acRound = Number(b.dataset.acRound); renderView(); });
  document.querySelectorAll("[data-ac-enr]").forEach(b=> b.onclick = async ()=>{
    const sid = b.dataset.acEnr, sem = viewSem(), round = state.acRound || 1, st = studentById(sid);
    const ok = await confirmModal({ title:`Approve Round ${round} enrollment?`, message:`${st.name} (${st.rollNo}) — ${ordinalSuffix(sem)} Semester.`, confirmText:"Approve" });
    if(!ok) return;
    approveEnrollment(sid, sem, round); toast("Enrollment approved","success"); rerender();
  });
  document.querySelectorAll("[data-ac-undo]").forEach(b=> b.onclick = async ()=>{
    const e = DB.enrollments.find(x=>x.id===b.dataset.acUndo); const st = studentById(e.studentId);
    const ok = await confirmModal({ title:"Withdraw this enrollment?", message:`${st.name}: Round ${e.round} enrollment will be marked withdrawn.`, confirmText:"Withdraw", danger:true });
    if(!ok) return;
    e.deleted = true; e.updatedAt = Date.now(); addLog(`Enrollment withdrawn (Round ${e.round}, ${ordinalSuffix(Number(e.semester))} Sem): ${st.name}`); rerender();
  });
  const all = document.getElementById("acApproveAll");
  if(all) all.onclick = async ()=>{
    const sem = viewSem(), round = state.acRound || 1;
    const todo = acRoster().filter(s=>!enrolledAny(s.id,sem) && !enrollmentBlockers(s,sem).length);
    if(!todo.length){ toast("No eligible students","info"); return; }
    const ok = await confirmModal({ title:`Approve Round ${round}?`, message:`${todo.length} eligible student(s) will be enrolled in ${ordinalSuffix(sem)} Sem. Students who are not eligible are left out.`, confirmText:"Approve all" });
    if(!ok) return;
    todo.forEach(s=>approveEnrollment(s.id, sem, round)); toast(`${todo.length} enrolled`,"success"); rerender();
  };
  document.querySelectorAll("[data-ac-edit]").forEach(b=> b.onclick = ()=> openAcademicModal(b.dataset.acEdit));

  const add = document.getElementById("acAddCarry"); if(add) add.onclick = openCarryModal;
  document.querySelectorAll("[data-ac-attempt]").forEach(b=> b.onclick = ()=> openAttemptModal(b.dataset.acAttempt));
  document.querySelectorAll("[data-ac-delcarry]").forEach(b=> b.onclick = async ()=>{
    const c = DB.carryPapers.find(x=>x.id===b.dataset.acDelcarry);
    const ok = await confirmModal({ title:"Delete this carry paper?", message:`${c.subjectName||c.subjectCode} will be removed from the list.`, confirmText:"Delete", danger:true });
    if(!ok) return; c.deleted = true; c.updatedAt = Date.now(); addLog(`Carry paper deleted: ${c.subjectCode||c.subjectName}`); rerender();
  });

  const minInput = document.getElementById("acMinAtt");
  if(minInput) minInput.onchange = ()=>{ const v = Number(minInput.value); if(v>=1 && v<=100){ DB.settings.minAttendance = v; saveDB(DB); renderView(); } };
  const ex = document.getElementById("acExportShort");
  if(ex) ex.onclick = ()=>{
    const rows = [["Roll No","Name","Subject Code","Subject","Attended","Conducted","Attendance %","Classes needed"]];
    acShortages().forEach(r=>r.short.forEach(x=>rows.push([r.st.rollNo, r.st.name, x.sub.code, x.sub.name, x.p.present, x.p.conducted, x.p.pct, x.need])));
    acExport(`attendance-below-${minAttendance()}-${ordinalSuffix(viewSem())}-sem.xlsx`, rows);
  };
}

function acModal(html){
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `<div class="modal" style="max-height:90vh;overflow:auto;">${html}</div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener("click", e=>{ if(e.target===backdrop) backdrop.remove(); });
  backdrop.querySelectorAll("[data-close]").forEach(b=> b.onclick = ()=> backdrop.remove());
  return backdrop;
}
function openAcademicModal(sid){
  const st = studentById(sid), batch = st.admissionBatch || activeBatchInfo().name;
  const m = acModal(`<h3>✏️ Academic Status</h3><p class="sub">${escapeHtml(st.name)} (${escapeHtml(st.rollNo)})</p>
    <div class="field"><label>Academic Status</label><select class="field-input" id="acStatus">${ACADEMIC_STATUSES.map(s=>`<option ${s===(st.academicStatus||"Regular")?"selected":""}>${escapeHtml(s)}</option>`).join("")}</select></div>
    <div class="field"><label>Original Admission Batch</label><input class="field-input" id="acAdm" value="${escapeHtml(batch)}"></div>
    <div class="field"><label>Current Attending Batch</label><input class="field-input" id="acAtt" value="${escapeHtml(st.attendingBatch||batch)}"></div>
    <div class="field"><label>Remarks</label><input class="field-input" id="acRem" value="${escapeHtml(st.academicRemarks||"")}"></div>
    <p class="sub" style="text-align:left;font-size:12px;">Admission batch and attending batch are kept separately. A repeater stays one student, with the original batch unchanged.</p>
    <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="acSave">Save</button></div>`);
  m.querySelector("#acSave").onclick = ()=>{
    const before = `${st.academicStatus||"Regular"} / ${batch} / ${st.attendingBatch||batch}`;
    st.academicStatus = m.querySelector("#acStatus").value;
    st.admissionBatch = m.querySelector("#acAdm").value.trim() || batch;
    st.attendingBatch = m.querySelector("#acAtt").value.trim() || st.admissionBatch;
    st.academicRemarks = m.querySelector("#acRem").value.trim();
    st.updatedAt = Date.now();
    addLog(`Academic status changed: ${st.name} — ${before} → ${st.academicStatus} / ${st.admissionBatch} / ${st.attendingBatch}`);
    saveDB(DB); m.remove(); toast("Saved","success"); renderView();
  };
}
function openCarryModal(){
  const roster = acRoster();
  const m = acModal(`<h3>➕ Add Carry Paper</h3><div id="acErr"></div>
    <div class="field"><label>Student</label><select class="field-input" id="cpStu">${roster.map(s=>`<option value="${s.id}">${escapeHtml(s.rollNo)} — ${escapeHtml(s.name)}</option>`).join("")}</select></div>
    <div class="field"><label>Paper is from semester</label><select class="field-input" id="cpSem">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${n===Math.max(1,viewSem()-1)?"selected":""}>${ordinalSuffix(n)} Semester</option>`).join("")}</select></div>
    <div class="field"><label>Subject Code</label><input class="field-input" id="cpCode"></div>
    <div class="field"><label>Subject Name${reqStar()}</label><input class="field-input" id="cpName"></div>
    <div class="field"><label>Type</label><select class="field-input" id="cpType"><option>Theory</option><option>Practical</option><option>Term Work</option></select></div>
    <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="cpSave">Add</button></div>`);
  m.querySelector("#cpSave").onclick = ()=>{
    const name = m.querySelector("#cpName").value.trim();
    if(!name || !roster.length){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ Please enter the subject name.</div>`; return; }
    const sid = m.querySelector("#cpStu").value, st = studentById(sid);
    DB.carryPapers = DB.carryPapers || [];
    DB.carryPapers.push({ id:"cp"+Date.now(), studentId:sid, semester:Number(m.querySelector("#cpSem").value),
      subjectCode:m.querySelector("#cpCode").value.trim(), subjectName:name, type:m.querySelector("#cpType").value,
      status:"Pending", attempts:[], updatedAt:Date.now() });
    addLog(`Carry paper added: ${st.name} — ${name}`);
    saveDB(DB); m.remove(); toast("Carry paper added","success"); renderView();
  };
}
function openAttemptModal(id){
  const c = DB.carryPapers.find(x=>x.id===id), st = studentById(c.studentId);
  const m = acModal(`<h3>📝 Exam Result</h3><p class="sub">${escapeHtml(st.name)} — ${escapeHtml(c.subjectName)}</p>
    <div class="field"><label>Examination</label><select class="field-input" id="atEx"><option>Compartmental</option><option>Supplementary</option><option>Regular</option></select></div>
    <div class="field"><label>Date</label><input class="field-input" type="date" id="atDate" value="${acToday()}"></div>
    <div class="field"><label>Result</label><select class="field-input" id="atRes"><option>Pass</option><option>Fail</option><option>Absent</option></select></div>
    <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="atSave">Save</button></div>`);
  m.querySelector("#atSave").onclick = ()=>{
    c.attempts = c.attempts || [];
    const a = { no:c.attempts.length+1, exam:m.querySelector("#atEx").value, date:m.querySelector("#atDate").value, result:m.querySelector("#atRes").value };
    c.attempts.push(a);
    if(a.result === "Pass") c.status = "Cleared";
    c.updatedAt = Date.now();
    addLog(`Carry paper result: ${st.name} — ${c.subjectName}: ${a.result} (${a.exam})`);
    saveDB(DB); m.remove(); toast(a.result==="Pass" ? "Carry paper cleared" : "Result saved","success"); renderView();
  };
}

/* ---------- Student portal: the student's own academic status ---------- */
function studentAcademicCard(rec){
  const batch = rec.admissionBatch || activeBatchInfo().name;
  const enr = (DB.enrollments||[]).filter(e=>!e.deleted && e.studentId===rec.id && semVisible(Number(e.semester))).sort((a,b)=>a.semester-b.semester||a.round-b.round);
  const carry = (DB.carryPapers||[]).filter(c=>!c.deleted && c.studentId===rec.id);
  return `<div class="card" style="padding:14px;margin-bottom:14px;">
    <h4 style="margin:0 0 8px;">🎓 My Academic Status</h4>
    <div style="font-size:13.5px;line-height:1.8;">
      Status: ${acChip(rec.academicStatus||"Regular", (rec.academicStatus||"Regular")==="Regular"?"ok":"warn")}<br>
      Admission batch: <b>${escapeHtml(batch)}</b>${rec.attendingBatch&&rec.attendingBatch!==batch?` · attending <b>${escapeHtml(rec.attendingBatch)}</b>`:""}<br>
      Enrollment: ${enr.length ? enr.map(e=>`${ordinalSuffix(Number(e.semester))} Sem — Round ${e.round} (${escapeHtml(e.date)})`).join("; ") : "not yet recorded"}<br>
      Carry papers: ${carry.length ? carry.map(c=>`${escapeHtml(c.subjectName)} (${ordinalSuffix(Number(c.semester))} Sem) — ${c.status==="Cleared"?"cleared":"pending"}`).join("; ") : "none"}
    </div></div>`;
}
