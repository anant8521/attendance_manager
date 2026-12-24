/* =========================================================
   RESULTS & MARKS — internal marks (class test / teacher assessment),
   board results, verification, carry-paper sync and import of the
   previous semester's results (SBTE Bihar DER 2023, Rules 9, 11, 12).

   Board marks (DB.results) are kept apart from the institution's internal
   marks (DB.internalMarks). A result only affects carry papers and
   enrollment eligibility once an Admin has VERIFIED it.
========================================================= */
function schemeFor(code, type){
  const sub = findSubject(code);
  if(sub && Number(sub.maxInternal) && Number(sub.maxExternal)) return { int:Number(sub.maxInternal), ext:Number(sub.maxExternal) };
  if(/2420605$/.test(String(code||""))) return { int:50, ext:100 };           // Major Project: PLA 50 / ELA 100
  return (type||"Theory") === "Theory" ? { int:30, ext:70 } : { int:20, ext:30 };
}
function headFor(code, typeHint){
  const t = String(typeHint||"").toLowerCase();
  if(t.startsWith("t")) return "Theory";
  if(t) return "Lab";
  const sub = findSubject(code);
  if(sub) return sub.type === "Theory" ? "Theory" : "Lab";
  return /^P|^S/i.test(String(code||"")) ? "Lab" : "Theory";
}
// DER 11: theory needs 40% in the end-semester paper (28/70) AND 40% overall; practical / term work 40% overall.
function evalResult({head, internal, external, intMax, extMax, absent}){
  if(absent) return "Absent";
  const total = internal + external, max = intMax + extMax;
  if(head === "Theory" && external < 0.4 * extMax) return "Fail";
  return total >= 0.4 * max ? "Pass" : "Fail";
}
function resultId(sid, sem, code, exam){ return `res_${sid}_${sem}_${String(code).replace(/\W/g,"")}_${exam}`; }
function buildResult({sid, sem, code, name, head, exam, internal, external, intMax, extMax, absent, date}){
  const total = absent ? 0 : internal + external;
  return { id:resultId(sid, sem, code, exam), studentId:sid, semester:Number(sem), subjectCode:code, subjectName:name||"", head, exam,
    internal: absent ? 0 : internal, external: absent ? 0 : external, intMax, extMax, total, absent: !!absent,
    result: evalResult({head, internal, external, intMax, extMax, absent}),
    verified:false, date: date || acToday(), updatedAt:Date.now() };
}
function putResult(rec){
  DB.results = DB.results || [];
  const i = DB.results.findIndex(x=>x.id===rec.id);
  if(i >= 0){
    if(DB.results[i].verified && !DB.results[i].deleted) return "skipped";   // verified results are never overwritten silently
    DB.results[i] = rec; return "updated";
  }
  DB.results.push(rec); return "added";
}

/* A verified result keeps the carry-paper list right: fail/absent adds or updates a carry paper, pass clears it. */
function syncCarryFromResult(r){
  DB.carryPapers = DB.carryPapers || [];
  const st = studentById(r.studentId); if(!st) return;
  let cp = DB.carryPapers.find(c=>!c.deleted && c.studentId===r.studentId && c.subjectCode===r.subjectCode && Number(c.semester)===Number(r.semester));
  if(r.result === "Pass"){
    if(!cp) return;
    cp.attempts = cp.attempts || [];
    if(!cp.attempts.some(a=>a.resultId===r.id)) cp.attempts.push({ no:cp.attempts.length+1, exam:r.exam, date:r.date, result:"Pass", resultId:r.id });
    cp.status = "Cleared"; cp.updatedAt = Date.now(); return;
  }
  if(!cp){
    cp = { id:"cp"+Date.now()+Math.random().toString(36).slice(2,5), studentId:r.studentId, semester:Number(r.semester), subjectCode:r.subjectCode,
      subjectName:r.subjectName, type:r.head==="Theory"?"Theory":"Practical", status:"Pending", attempts:[], source:"result", updatedAt:Date.now() };
    DB.carryPapers.push(cp);
  }
  cp.attempts = cp.attempts || [];
  if(!cp.attempts.some(a=>a.resultId===r.id)) cp.attempts.push({ no:cp.attempts.length+1, exam:r.exam, date:r.date, result:r.result, resultId:r.id });
  cp.status = "Pending"; cp.updatedAt = Date.now();
}
function verifyResult(r){
  r.verified = true; r.verifiedBy = currentUser.fullName; r.verifiedAt = acToday(); r.updatedAt = Date.now();
  syncCarryFromResult(r);
}

/* ---------- helpers ---------- */
function facultyOwns(sub){
  const f = String(sub.faculty||"").toLowerCase(), me = String(currentUser.fullName||"").toLowerCase();
  return !!me && f.includes(me);
}
function canEditSubject(sub){ return isHod() || !DB.settings.facultyOnlyAssigned || facultyOwns(sub); }
function semSubjects(sem){ return subjectsWithHistory().filter(x=>semOf(x)===sem); }
function resultChip(r){
  return acChip(r.result, r.result==="Pass" ? "ok" : r.result==="Absent" ? "warn" : "bad");
}

/* ---------- page ---------- */
function renderResults(){
  const tab = state.rsTab || "internal";
  const tabs = [["internal","✍️ Internal Marks"],["board","🏛️ Board Results"]];
  return `
  <div class="section-title"><h2>📝 Results & Marks</h2></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
    ${tabs.map(([id,l])=>`<button type="button" class="btn ${tab===id?"btn-gold":""}" data-rs-tab="${id}">${l}</button>`).join("")}
  </div>
  ${tab==="board" ? rsBoardHtml() : rsInternalHtml()}`;
}

function rsInternalHtml(){
  const sem = viewSem(), subs = semSubjects(sem).filter(canEditSubject);
  if(!subs.length) return `<div class="panel" style="padding:20px;text-align:center;color:var(--text-dim);">No subjects ${isHod()?"in this semester yet.":"assigned to you in this semester."}</div>`;
  const code = subs.some(x=>x.code===state.rsSubject) ? state.rsSubject : subs[0].code;
  state.rsSubject = code;
  const sub = findSubject(code), sc = schemeFor(code, sub.type), theory = sub.type === "Theory";
  const rows = acRoster().map(st=>{
    const m = (DB.internalMarks||[]).find(x=>x.id===`im_${sem}_${code}_${st.id}`) || {};
    const inp = (f, max, v) => `<input type="number" class="field-input" style="width:72px;padding:6px;" min="0" max="${max}" step="0.5" data-im="${st.id}|${f}" value="${v===undefined?"":v}">`;
    return `<tr><td class="roll-mono">${escapeHtml(st.rollNo)}</td><td class="td-name">${escapeHtml(st.name)}</td>
      ${theory ? `<td>${inp("ct",20,m.ct)}</td><td>${inp("ta",10,m.ta)}</td>` : `<td>${inp("internal",sc.int,m.internal)}</td>`}</tr>`;
  }).join("");
  return `
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:end;">
    <div class="field" style="margin:0;min-width:220px;"><label>Subject</label>
      <select class="field-input" id="rsSubject">${subs.map(x=>`<option value="${escapeHtml(x.code)}" ${x.code===code?"selected":""}>${escapeHtml(x.code)} — ${escapeHtml(x.name)}</option>`).join("")}</select></div>
    <span style="flex:1"></span>
    <button type="button" class="btn btn-primary" id="rsSaveInternal">💾 Save Marks</button>
  </div>
  <p class="sub" style="text-align:left;margin:0 0 10px;">${theory ? "Class Test out of 20 and Teacher Assessment out of 10 (DER 2023, Rule 9.2). Absent in a class test = 0." : `Internal / progressive assessment out of ${sc.int}.`}</p>
  <div class="panel" style="overflow-x:auto;"><table class="roster"><thead><tr><th>Roll</th><th>Name</th>${theory?"<th>CT /20</th><th>TA /10</th>":`<th>Internal /${sc.int}</th>`}</tr></thead>
  <tbody>${rows || `<tr><td colspan="4" style="padding:20px;text-align:center;">No students.</td></tr>`}</tbody></table></div>`;
}

function rsBoardHtml(){
  const sem = viewSem(), hod = isHod();
  const ids = new Set(acRoster().map(s=>s.id));
  const f = state.rsFilter || "all";
  let list = (DB.results||[]).filter(r=>!r.deleted && Number(r.semester)===sem && ids.has(r.studentId));
  if(f !== "all") list = list.filter(r=>r.subjectCode===f);
  list.sort((a,b)=> String((studentById(a.studentId)||{}).rollNo).localeCompare(String((studentById(b.studentId)||{}).rollNo), undefined, {numeric:true}) || a.subjectCode.localeCompare(b.subjectCode));
  const all = (DB.results||[]).filter(r=>!r.deleted && Number(r.semester)===sem && ids.has(r.studentId));
  const codes = Array.from(new Set(all.map(r=>r.subjectCode)));
  const unver = all.filter(r=>!r.verified).length;
  return `
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
    ${acChip(`${ordinalSuffix(sem)} Sem`)} ${acChip(`Pass ${all.filter(r=>r.result==="Pass").length}`,"ok")} ${acChip(`Fail ${all.filter(r=>r.result==="Fail").length}`,"bad")}
    ${acChip(`Absent ${all.filter(r=>r.result==="Absent").length}`,"warn")} ${acChip(`Not verified ${unver}`, unver?"warn":"ok")}
    <span style="flex:1"></span>
    ${hod ? `<button type="button" class="btn btn-sm" id="rsImport">📥 Import Results</button>
    <button type="button" class="btn btn-sm" id="rsAdd">➕ Add Result</button>
    <button type="button" class="btn btn-sm btn-success" id="rsVerifyAll" ${unver?"":"disabled"}>✅ Verify all (${unver})</button>` : ""}
    <button type="button" class="btn btn-sm" id="rsExport">📗 Export</button>
  </div>
  <div class="field" style="max-width:260px;"><label>Subject</label><select class="field-input" id="rsFilter"><option value="all">All subjects</option>${codes.map(c=>`<option ${c===f?"selected":""}>${escapeHtml(c)}</option>`).join("")}</select></div>
  <p class="sub" style="text-align:left;margin:0 0 10px;">Board results stay separate from internal marks. They change carry papers and enrollment only after an Admin verifies them.</p>
  <div class="panel" style="overflow-x:auto;"><table class="roster">
    <thead><tr><th>Student</th><th>Subject</th><th>Exam</th><th>Int</th><th>Ext</th><th>Total</th><th>Result</th><th></th></tr></thead>
    <tbody>${list.map(r=>{
      const st = studentById(r.studentId);
      return `<tr><td class="td-name">${escapeHtml(st.name)}<div style="font-size:11.5px;font-weight:400;color:var(--text-dim);">Roll ${escapeHtml(st.rollNo)}</div></td>
        <td style="font-size:12.5px;">${escapeHtml(r.subjectCode)}<div style="color:var(--text-dim);">${escapeHtml(r.subjectName||"")}</div></td>
        <td>${escapeHtml(r.exam)}</td><td>${r.absent?"AB":r.internal}/${r.intMax}</td><td>${r.absent?"AB":r.external}/${r.extMax}</td><td><b>${r.total}</b>/${r.intMax+r.extMax}</td>
        <td>${resultChip(r)}<div style="font-size:11px;margin-top:3px;">${r.verified?`✔ verified`:`⏳ not verified`}</div></td>
        <td style="white-space:nowrap;">${hod ? `${r.verified?"":`<button type="button" class="btn btn-sm btn-success" data-rs-verify="${r.id}">✔</button> `}<button type="button" class="btn btn-sm btn-outline-danger" data-rs-del="${r.id}">🗑️</button>` : ""}</td></tr>`;
    }).join("") || `<tr><td colspan="8" style="padding:20px;text-align:center;color:var(--text-dim);">No board results for this semester yet.${hod?" Use Import Results or Add Result.":""}</td></tr>`}</tbody>
  </table></div>`;
}

/* ---------- events ---------- */
function bindResultsEvents(){
  const redraw = ()=>{ saveDB(DB); renderView(); };
  document.querySelectorAll("[data-rs-tab]").forEach(b=> b.onclick = ()=>{ state.rsTab = b.dataset.rsTab; renderView(); });
  const subSel = document.getElementById("rsSubject"); if(subSel) subSel.onchange = ()=>{ state.rsSubject = subSel.value; renderView(); };
  const fil = document.getElementById("rsFilter"); if(fil) fil.onchange = ()=>{ state.rsFilter = fil.value; renderView(); };

  const save = document.getElementById("rsSaveInternal");
  if(save) save.onclick = ()=>{
    const sem = viewSem(), code = state.rsSubject, sub = findSubject(code), sc = schemeFor(code, sub.type), theory = sub.type === "Theory";
    DB.internalMarks = DB.internalMarks || [];
    const byStu = {};
    document.querySelectorAll("[data-im]").forEach(inp=>{ const [sid,f] = inp.dataset.im.split("|"); (byStu[sid] = byStu[sid] || {})[f] = inp.value; });
    const limit = { ct:20, ta:10, internal:sc.int };
    for(const sid in byStu) for(const f in byStu[sid]){
      const v = byStu[sid][f]; if(v==="") continue;
      if(isNaN(Number(v)) || Number(v) < 0 || Number(v) > limit[f]){ toast(`${studentById(sid).name}: ${f.toUpperCase()} must be 0–${limit[f]}`,"error"); return; }
    }
    let n = 0;
    for(const sid in byStu){
      const vals = byStu[sid]; if(Object.values(vals).every(v=>v==="")) continue;
      const id = `im_${sem}_${code}_${sid}`; let rec = DB.internalMarks.find(x=>x.id===id);
      if(!rec){ rec = { id, studentId:sid, semester:sem, subjectCode:code }; DB.internalMarks.push(rec); }
      for(const f in vals) rec[f] = vals[f]==="" ? undefined : Number(vals[f]);
      rec.updatedAt = Date.now(); rec.enteredBy = currentUser.fullName; n++;
    }
    addLog(`Internal marks saved: ${code} (${n} students)`); toast(`Saved ${n} students`,"success"); redraw();
  };

  document.querySelectorAll("[data-rs-verify]").forEach(b=> b.onclick = ()=>{
    const r = DB.results.find(x=>x.id===b.dataset.rsVerify); verifyResult(r);
    addLog(`Result verified: ${studentById(r.studentId).name} — ${r.subjectCode} (${r.result})`); toast("Verified","success"); redraw();
  });
  const va = document.getElementById("rsVerifyAll");
  if(va) va.onclick = async ()=>{
    const sem = viewSem(), ids = new Set(acRoster().map(s=>s.id));
    const todo = DB.results.filter(r=>!r.deleted && !r.verified && Number(r.semester)===sem && ids.has(r.studentId));
    const ok = await confirmModal({ title:"Verify all results?", message:`${todo.length} result(s) will be marked verified. Failed or absent papers become carry papers.`, confirmText:"Verify" });
    if(!ok) return; todo.forEach(verifyResult); addLog(`${todo.length} results verified (${ordinalSuffix(sem)} Sem)`); toast("All verified","success"); redraw();
  };
  document.querySelectorAll("[data-rs-del]").forEach(b=> b.onclick = async ()=>{
    const r = DB.results.find(x=>x.id===b.dataset.rsDel);
    const ok = await confirmModal({ title:"Delete this result?", message:`${studentById(r.studentId).name} — ${r.subjectCode}. ${r.verified?"Carry papers already created from it are not removed.":""}`, confirmText:"Delete", danger:true });
    if(!ok) return; r.deleted = true; r.updatedAt = Date.now(); addLog(`Result deleted: ${r.subjectCode}`); redraw();
  });
  const add = document.getElementById("rsAdd"); if(add) add.onclick = openResultModal;
  const imp = document.getElementById("rsImport"); if(imp) imp.onclick = openImportModal;
  const ex = document.getElementById("rsExport");
  if(ex) ex.onclick = ()=>{
    const sem = viewSem(), rows = [["Roll No","Name","Subject Code","Subject","Exam","Internal","External","Total","Result","Verified"]];
    (DB.results||[]).filter(r=>!r.deleted && Number(r.semester)===sem).forEach(r=>{ const s = studentById(r.studentId); if(s) rows.push([s.rollNo,s.name,r.subjectCode,r.subjectName,r.exam,r.internal,r.external,r.total,r.result,r.verified?"Yes":"No"]); });
    acExport(`results-${ordinalSuffix(sem)}-sem.xlsx`, rows);
  };
}

function openResultModal(){
  const sem = viewSem(), subs = semSubjects(sem), roster = acRoster();
  const m = acModal(`<h3>➕ Add Board Result</h3><div id="acErr"></div>
    <div class="field"><label>Student</label><select class="field-input" id="arStu">${roster.map(s=>`<option value="${s.id}">${escapeHtml(s.rollNo)} — ${escapeHtml(s.name)}</option>`).join("")}</select></div>
    <div class="field"><label>Subject</label><select class="field-input" id="arSub">${subs.map(x=>`<option value="${escapeHtml(x.code)}">${escapeHtml(x.code)} — ${escapeHtml(x.name)}</option>`).join("")}</select></div>
    <div class="field"><label>Examination</label><select class="field-input" id="arEx"><option>Regular</option><option>Supplementary</option><option>Compartmental</option></select></div>
    <div class="field"><label>Internal marks</label><input class="field-input" type="number" id="arInt" min="0"></div>
    <div class="field"><label>External (end-semester) marks</label><input class="field-input" type="number" id="arExt" min="0"></div>
    <label class="remember-row"><input type="checkbox" id="arAb"> Absent in the examination</label>
    <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="arSave">Save</button></div>`);
  const fillInternal = ()=>{
    const code = m.querySelector("#arSub").value, sid = m.querySelector("#arStu").value;
    const im = (DB.internalMarks||[]).find(x=>x.id===`im_${sem}_${code}_${sid}`);
    if(im) m.querySelector("#arInt").value = im.internal !== undefined ? im.internal : (Number(im.ct||0) + Number(im.ta||0));
  };
  m.querySelector("#arSub").onchange = fillInternal; m.querySelector("#arStu").onchange = fillInternal; fillInternal();
  m.querySelector("#arSave").onclick = ()=>{
    const sub = findSubject(m.querySelector("#arSub").value), sid = m.querySelector("#arStu").value, ab = m.querySelector("#arAb").checked;
    const sc = schemeFor(sub.code, sub.type), internal = Number(m.querySelector("#arInt").value||0), external = Number(m.querySelector("#arExt").value||0);
    if(!ab && (internal > sc.int || external > sc.ext || internal < 0 || external < 0)){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ Internal max ${sc.int}, external max ${sc.ext}.</div>`; return; }
    const rec = buildResult({ sid, sem, code:sub.code, name:sub.name, head:headFor(sub.code, sub.type), exam:m.querySelector("#arEx").value, internal, external, intMax:sc.int, extMax:sc.ext, absent:ab });
    const r = putResult(rec);
    if(r==="skipped"){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ A verified result already exists for this student, subject and examination.</div>`; return; }
    addLog(`Result added: ${studentById(sid).name} — ${sub.code} (${rec.result})`); saveDB(DB); m.remove(); toast("Result saved (not verified yet)","success"); renderView();
  };
}

/* ---------- import last semester's results from Excel / CSV ---------- */
const RS_HEADERS = {
  roll:["roll","rollno","rollnumber"], reg:["reg","regno","registrationno","registration","registrationnumber"],
  code:["subjectcode","code","papercode"], name:["subjectname","subject","papername","paper"], type:["type","head"],
  internal:["internal","internalmarks","int","pta","progressive"], external:["external","externalmarks","ese","eta","ext","board","boardmarks"],
  intMax:["intmax","internalmax","maxinternal"], extMax:["extmax","externalmax","maxexternal"],
  result:["result","resultstatus","status"], exam:["exam","examination"], sem:["semester","sem"]
};
function rsNorm(h){ return String(h).toLowerCase().replace(/[^a-z0-9]/g,""); }
function rsPick(row, key){
  for(const k in row) if(RS_HEADERS[key].includes(rsNorm(k))) return row[k];
  return "";
}
function rsParseRows(rows, defSem, defExam){
  const out = { good:[], bad:[] };
  rows.forEach((row, i)=>{
    const roll = String(rsPick(row,"roll")).trim(), reg = String(rsPick(row,"reg")).trim(), code = String(rsPick(row,"code")).trim();
    if(!code && !roll && !reg) return;
    const st = (reg && DB.students.find(s=>!s.deleted && String(s.regNo).trim()===reg)) || (roll && DB.students.find(s=>!s.deleted && String(s.rollNo).trim()===roll));
    if(!st){ out.bad.push(`Row ${i+2}: student not found (${reg||roll||"blank"})`); return; }
    if(!code){ out.bad.push(`Row ${i+2}: subject code missing`); return; }
    const head = headFor(code, rsPick(row,"type")), sub = findSubject(code), sc = schemeFor(code, head==="Theory"?"Theory":"Lab");
    const intMax = Number(rsPick(row,"intMax")) || sc.int, extMax = Number(rsPick(row,"extMax")) || sc.ext;
    const rawE = String(rsPick(row,"external")).trim().toUpperCase(), rawR = String(rsPick(row,"result")).trim().toLowerCase();
    const absent = ["AB","A","ABS","ABSENT"].includes(rawE) || rawR.startsWith("ab");
    const internal = Number(rsPick(row,"internal")) || 0, external = absent ? 0 : Number(rawE) || 0;
    if(!absent && (internal > intMax || external > extMax)){ out.bad.push(`Row ${i+2}: marks above maximum (${intMax}/${extMax})`); return; }
    const exam = ["Regular","Supplementary","Compartmental"].find(x=>x.toLowerCase()===String(rsPick(row,"exam")).trim().toLowerCase()) || defExam;
    const sem = Number(rsPick(row,"sem")) || defSem;
    out.good.push(buildResult({ sid:st.id, sem, code, name:String(rsPick(row,"name")||"").trim() || (sub?sub.name:""), head, exam, internal, external, intMax, extMax, absent }));
  });
  return out;
}
function openImportModal(){
  const m = acModal(`<h3>📥 Import Results</h3><div id="acErr"></div>
    <p class="sub" style="text-align:left;">Excel or CSV with columns: <b>Roll No</b> or <b>Reg No</b>, <b>Subject Code</b>, <b>Internal</b>, <b>External</b> (AB for absent). Optional: Subject Name, Type, Exam, Semester, Result, Int Max, Ext Max.</p>
    <div class="field"><label>Semester of these results</label><select class="field-input" id="imSem">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${n===Math.max(1,currentSemester()-1)?"selected":""}>${ordinalSuffix(n)} Semester</option>`).join("")}</select></div>
    <div class="field"><label>Examination</label><select class="field-input" id="imEx"><option>Regular</option><option>Supplementary</option><option>Compartmental</option></select></div>
    <div class="field"><label>File</label><input class="field-input" type="file" id="imFile" accept=".xlsx,.xls,.csv"></div>
    <div id="imPreview"></div>
    <div class="actions"><button class="btn btn-sm" id="imTemplate" style="margin-right:auto;">⬇️ Template</button><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="imGo" disabled>Import</button></div>`);
  let parsed = null;
  m.querySelector("#imTemplate").onclick = ()=> acExport("results-import-template.xlsx", [["Roll No","Reg No","Subject Code","Subject Name","Type","Internal","External","Exam"],["01","2400123","T2420501","Example subject","Theory",24,45,"Regular"]]);
  const read = ()=>{
    const f = m.querySelector("#imFile").files[0]; if(!f) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      try{
        const wb = XLSX.read(new Uint8Array(reader.result), { type:"array" });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval:"" });
        parsed = rsParseRows(rows, Number(m.querySelector("#imSem").value), m.querySelector("#imEx").value);
        m.querySelector("#imPreview").innerHTML = `<div class="note-strip" style="margin-top:0;">✅ <span>${parsed.good.length} rows ready.${parsed.bad.length?` <b>${parsed.bad.length} skipped:</b><br>${parsed.bad.slice(0,6).map(escapeHtml).join("<br>")}${parsed.bad.length>6?"<br>…":""}`:""}</span></div>`;
        m.querySelector("#imGo").disabled = !parsed.good.length;
      }catch(e){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ Could not read this file.</div>`; }
    };
    reader.readAsArrayBuffer(f);
  };
  m.querySelector("#imFile").onchange = read; m.querySelector("#imSem").onchange = read; m.querySelector("#imEx").onchange = read;
  m.querySelector("#imGo").onclick = ()=>{
    const c = { added:0, updated:0, skipped:0 };
    parsed.good.forEach(r=>{ c[putResult(r)]++; });
    addLog(`Results imported: ${c.added} added, ${c.updated} updated, ${c.skipped} skipped (already verified)`);
    saveDB(DB); m.remove(); state.rsTab = "board"; renderView();
    toast(`Imported ${c.added+c.updated} results. Verify them to update carry papers.`,"success");
  };
}

/* ---------- Student portal: own marks and results ---------- */
function studentResultsCard(rec){
  const res = (DB.results||[]).filter(r=>!r.deleted && r.verified && r.studentId===rec.id && semVisible(Number(r.semester))).sort((a,b)=>a.semester-b.semester||a.subjectCode.localeCompare(b.subjectCode));
  const im = (DB.internalMarks||[]).filter(x=>x.studentId===rec.id && semVisible(Number(x.semester)));
  if(!res.length && !im.length) return "";
  const bySem = {}; res.forEach(r=>(bySem[r.semester] = bySem[r.semester] || []).push(r));
  return `<div class="card" style="padding:14px;margin-bottom:14px;">
    <h4 style="margin:0 0 8px;">📝 My Marks & Results</h4>
    ${im.length ? `<div style="font-size:13px;margin-bottom:8px;"><b>Internal marks</b><br>${im.map(x=>`${escapeHtml(x.subjectCode)}: ${x.internal!==undefined?x.internal:(Number(x.ct||0)+Number(x.ta||0))}`).join(" · ")}</div>` : ""}
    ${Object.keys(bySem).map(s=>`<div style="font-size:13px;margin-bottom:6px;"><b>${ordinalSuffix(Number(s))} Semester</b><br>${bySem[s].map(r=>`${escapeHtml(r.subjectCode)} (${escapeHtml(r.exam)}): ${r.absent?"AB":r.total+"/"+(r.intMax+r.extMax)} — <b>${escapeHtml(r.result)}</b>`).join("<br>")}</div>`).join("")}
  </div>`;
}
