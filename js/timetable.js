/* =========================================================
   TIMETABLE — weekly timetable per semester, with rooms and holidays.
   HOD / Admin edit; Teachers and Students view (read-only).
========================================================= */
const TT_DAYS = [[1,"Monday"],[2,"Tuesday"],[3,"Wednesday"],[4,"Thursday"],[5,"Friday"],[6,"Saturday"]];
const TT_PERIODS = [[1,"10:00–11:00"],[2,"11:00–12:00"],[3,"12:00–1:00"],[4,"2:00–3:00"],[5,"3:00–4:00"],[6,"4:00–5:00"]];
const TT_COLORS = ["#fdf0d5","#e4f4d6","#e3dcf8","#f8dcec","#d8e8fb","#fbe3d4","#d6f2ee"];

// 6th Semester timetable, Electrical Engineering 2026-27 (from the department's photo).
const TT_SEM6 = {
  1:[[1,"T2420603C"],[2,"P2420605",2],[4,"T2420601"],[5,"P2420603C",2]],
  2:[[1,"Tutorial"],[2,"T2420603C"],[3,"T2400604G"],[4,"Tutorial"],[5,"P2420602",2]],
  3:[[1,"T2420601"],[2,"T2420603C"],[3,"T2400604G"],[4,"T2420602"],[5,"P2400604G",2]],
  4:[[1,"T2400110"],[2,"P2420605",2],[4,"T2420602"],[5,"P2420603C",2]],
  5:[[1,"T2420602"],[2,"P2420605",2],[4,"T2420601"],[5,"P2400604G",2]],
  6:[[1,"T2400604G"],[2,"P2420605",2],[4,"T2400408"],[5,"P2420602",2]]
};
function ttSlots(sem){ return (DB.timetable||[]).filter(s=>!s.deleted && Number(s.semester)===sem); }
function ttSlot(sem, day, period){ return ttSlots(sem).find(s=>s.day===day && s.period===period); }
function ttColor(key){ let h = 0; for(const c of String(key)) h = (h*31 + c.charCodeAt(0)) >>> 0; return TT_COLORS[h % TT_COLORS.length]; }
function ttPut(sem, day, period, data){
  DB.timetable = DB.timetable || [];
  const id = `tt_${sem}_${day}_${period}`; let s = DB.timetable.find(x=>x.id===id);
  if(!s){ s = { id, semester:sem, day, period }; DB.timetable.push(s); }
  Object.assign(s, data, { deleted:false, updatedAt:Date.now() });
}
function ttClear(sem, day, period){
  const s = (DB.timetable||[]).find(x=>x.id===`tt_${sem}_${day}_${period}`);
  if(s){ s.deleted = true; s.updatedAt = Date.now(); }
}
function ttLoadSem6(){
  TT_SEM6[1] && Object.keys(TT_SEM6).forEach(d=>TT_SEM6[d].forEach(([p, code, span=1])=>{
    const meta = SEM6_SUBJECTS.find(x=>x[0]===code);
    for(let i=0;i<span;i++) ttPut(6, Number(d), p+i, { subjectCode: meta?code:"", subjectName: meta?meta[1]:code, faculty: meta?meta[3]:"", room:"F-09" });
  }));
}

function renderTimetable(){
  const sem = (isAdmin() ? viewSem() : currentSemester()), edit = isHod();
  const mode = state.ttMode || "week", slots = ttSlots(sem);
  const todayDow = (new Date().getDay() + 6) % 7 + 1;   // Mon=1 … Sun=7
  const todayIso = acToday(), hol = (DB.holidays||[]).find(h=>!h.deleted && h.date===todayIso);
  const days = mode==="today" ? TT_DAYS.filter(d=>d[0]===todayDow) : TT_DAYS;
  const cell = (day, p) => {
    const s = ttSlot(sem, day, p[0]);
    if(!s) return `<td ${edit?`data-tt-cell="${day}|${p[0]}" style="cursor:pointer;"`:""} class="tt-empty">${edit?"＋":""}</td>`;
    return `<td ${edit?`data-tt-cell="${day}|${p[0]}" style="cursor:pointer;background:${ttColor(s.subjectCode||s.subjectName)};"`:`style="background:${ttColor(s.subjectCode||s.subjectName)};"`}>
      <div style="font-weight:600;font-size:12.5px;line-height:1.25;">${escapeHtml(s.subjectName)}</div>
      <div style="font-size:11px;color:#555;">${escapeHtml(s.faculty||"")}${s.room?` · ${escapeHtml(s.room)}`:""}</div></td>`;
  };
  const head = `<tr><th>Day</th>${TT_PERIODS.slice(0,3).map(p=>`<th>${p[1]}</th>`).join("")}<th>🍽</th>${TT_PERIODS.slice(3).map(p=>`<th>${p[1]}</th>`).join("")}</tr>`;
  const body = days.map(([d,name])=>`<tr><td class="td-name" style="white-space:nowrap;${d===todayDow?"color:var(--gold,#c98a00);":""}">${name}</td>
    ${TT_PERIODS.slice(0,3).map(p=>cell(d,p)).join("")}<td style="background:var(--surface-2);font-size:10px;text-align:center;">RECESS</td>${TT_PERIODS.slice(3).map(p=>cell(d,p)).join("")}</tr>`).join("");
  const holidays = (DB.holidays||[]).filter(h=>!h.deleted).sort((a,b)=>a.date.localeCompare(b.date));
  return `
  <div class="section-title"><h2>🗓️ Timetable</h2></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
    ${acChip(`${ordinalSuffix(sem)} Semester`)}
    <button type="button" class="btn btn-sm ${mode==="week"?"btn-gold":""}" data-tt-mode="week">Week</button>
    <button type="button" class="btn btn-sm ${mode==="today"?"btn-gold":""}" data-tt-mode="today">Today</button>
    <span style="flex:1"></span>
    ${edit && !slots.length && ACTIVE_BATCH==="main" && sem===6 ? `<button type="button" class="btn btn-sm btn-primary" id="ttLoad6">📋 Load 6th Sem timetable</button>` : ""}
  </div>
  ${hol ? `<div class="note-strip" style="margin-top:0;">🎉 <span>Holiday today: <b>${escapeHtml(hol.name)}</b></span></div>` : ""}
  ${mode==="today" && todayDow===7 ? `<div class="panel" style="padding:18px;text-align:center;">Sunday — no classes.</div>` : `
  <div class="panel" style="overflow-x:auto;"><table class="roster tt-table" style="min-width:760px;"><thead>${head}</thead><tbody>${body}</tbody></table></div>`}
  ${edit ? `<p class="sub" style="text-align:left;">Tap a box to set or change the class. Rooms and teachers are stored per box.</p>` : ""}
  <h3 style="margin:18px 0 8px;">📅 Holidays</h3>
  <div class="panel" style="padding:12px;">
    ${holidays.map(h=>`<div class="settings-row"><span class="lbl">${escapeHtml(h.name)}<small>${escapeHtml(h.date)}</small></span>${edit?`<button type="button" class="btn btn-sm btn-outline-danger" data-tt-delhol="${h.id}">🗑️</button>`:""}</div>`).join("") || `<div style="color:var(--text-dim);font-size:13px;">No holidays added.</div>`}
    ${edit ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><input type="date" class="field-input" id="ttHolDate" style="max-width:170px;"><input class="field-input" id="ttHolName" placeholder="Holiday name" style="max-width:220px;"><button type="button" class="btn btn-sm btn-primary" id="ttHolAdd">➕ Add</button></div>` : ""}
  </div>`;
}

function bindTimetableEvents(){
  const redraw = ()=>{ saveDB(DB); renderView(); };
  document.querySelectorAll("[data-tt-mode]").forEach(b=> b.onclick = ()=>{ state.ttMode = b.dataset.ttMode; renderView(); });
  const l6 = document.getElementById("ttLoad6");
  if(l6) l6.onclick = ()=>{ ttLoadSem6(); addLog("6th Sem timetable loaded"); toast("Timetable loaded","success"); redraw(); };
  document.querySelectorAll("[data-tt-cell]").forEach(td=> td.onclick = ()=>{
    const [day, period] = td.dataset.ttCell.split("|").map(Number), sem = viewSem(), cur = ttSlot(sem, day, period);
    const subs = semSubjects(sem), dayName = TT_DAYS.find(d=>d[0]===day)[1];
    const m = acModal(`<h3>${dayName} · ${TT_PERIODS.find(p=>p[0]===period)[1]}</h3>
      <div class="field"><label>Class</label><select class="field-input" id="ttSub"><option value="">— empty —</option><option value="__tutorial" ${cur&&cur.subjectName==="Tutorial"?"selected":""}>Tutorial</option>${subs.map(x=>`<option value="${escapeHtml(x.code)}" ${cur&&cur.subjectCode===x.code?"selected":""}>${escapeHtml(x.code)} — ${escapeHtml(x.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Teacher</label><input class="field-input" id="ttFac" value="${escapeHtml(cur?cur.faculty:"")}"></div>
      <div class="field"><label>Room</label><input class="field-input" id="ttRoom" value="${escapeHtml(cur?cur.room:(ttSlots(sem)[0]||{}).room||"")}"></div>
      ${period<TT_PERIODS.length && period!==3 ? `<label class="remember-row"><input type="checkbox" id="ttNext"> Also fill the next period (for 2-hour labs)</label>` : ""}
      <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="ttSave">Save</button></div>`);
    m.querySelector("#ttSub").onchange = e=>{ const s = findSubject(e.target.value); if(s && !m.querySelector("#ttFac").value) m.querySelector("#ttFac").value = s.faculty || ""; };
    m.querySelector("#ttSave").onclick = ()=>{
      const v = m.querySelector("#ttSub").value, nextOn = m.querySelector("#ttNext") && m.querySelector("#ttNext").checked;
      const targets = nextOn ? [period, period+1] : [period];
      targets.forEach(p=>{
        if(!v) ttClear(sem, day, p);
        else { const s = findSubject(v); ttPut(sem, day, p, { subjectCode: v==="__tutorial"?"":v, subjectName: v==="__tutorial"?"Tutorial":s.name, faculty:m.querySelector("#ttFac").value.trim(), room:m.querySelector("#ttRoom").value.trim() }); }
      });
      addLog(`Timetable updated: ${ordinalSuffix(sem)} Sem ${dayName}`); m.remove(); redraw();
    };
  });
  const ha = document.getElementById("ttHolAdd");
  if(ha) ha.onclick = ()=>{
    const d = document.getElementById("ttHolDate").value, n = document.getElementById("ttHolName").value.trim();
    if(!d || !n){ toast("Enter the date and the holiday name","error"); return; }
    DB.holidays = DB.holidays || []; DB.holidays.push({ id:"h"+Date.now(), date:d, name:n, updatedAt:Date.now() });
    addLog(`Holiday added: ${n} (${d})`); redraw();
  };
  document.querySelectorAll("[data-tt-delhol]").forEach(b=> b.onclick = ()=>{
    const h = DB.holidays.find(x=>x.id===b.dataset.ttDelhol); h.deleted = true; h.updatedAt = Date.now(); redraw();
  });
}
