/* =========================================================
   TIMETABLE — weekly timetable per semester, with rooms and holidays.
   Admin edits; Teachers and Students view (read-only).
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
function ttSlotsAll(sem){ return (DB.timetable||[]).filter(s=>!s.deleted && Number(s.semester)===sem); }
// A class is "mine" when my name is in its teacher text, or it is taken by all faculties (e.g. Major Project).
function ttNameMatches(s){
  const me = String((typeof currentUser !== "undefined" && currentUser && currentUser.fullName) || "").toLowerCase().trim(), f = String(s.faculty||"").toLowerCase();
  return (!!me && f.includes(me)) || /\ball (ee )?facult/.test(f);
}
// Lecturers, Lab Assistants and Lab Instructors only ever see their own classes; Admin and students see the whole timetable.
function ttSlots(sem){
  const all = ttSlotsAll(sem);
  return (typeof currentUser !== "undefined" && currentUser && isFaculty()) ? all.filter(ttNameMatches) : all;
}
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

const TT_TIMES = { 1:[600,660], 2:[660,720], 3:[720,780], 4:[840,900], 5:[900,960], 6:[960,1020] };   // minutes from midnight
function ttFmt(min){ const h = Math.floor(min/60), m = min%60; return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`; }
const ttKey = s => `${s.subjectName}|${s.faculty||""}|${s.room||""}`;
// Consecutive periods of the same class become one block (e.g. a 2-hour lab). Recess (after period 3) always splits.
function ttBlocks(sem, day){
  const blocks = [];
  for(let p = 1; p <= TT_PERIODS.length; p++){
    const s = ttSlot(sem, day, p), last = blocks[blocks.length-1];
    if(s && last && last.slot && last.start + last.len === p && p !== 4 && ttKey(last.slot) === ttKey(s)) last.len++;
    else blocks.push({ start:p, len:1, slot:s || null });
  }
  return blocks;
}
const TT_MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// One date format everywhere on this page: "Friday, 25 Dec" (never "Today" / "Tomorrow" inside the text).
function ttDateLabel(d){ return `${TT_DAYS[ttDow(d)-1] ? TT_DAYS[ttDow(d)-1][1] : "Sunday"}, ${d.getDate()} ${TT_MONTHS[d.getMonth()]}`; }
function ttIso(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function ttDow(d){ return (d.getDay() + 6) % 7 + 1; }                  // Mon=1 … Sun=7
function ttHoliday(d){
  const iso = ttIso(d), h = (DB.holidays||[]).find(x=>!x.deleted && x.date === iso);
  if(h) return h;
  const c = (typeof calHoliday === "function") ? calHoliday(iso) : null;
  return c ? { name:c.title, date:iso } : null;      // official calendar: holidays and vacations
}
// The next time this same subject is taught after the running class (skips Sundays and holidays).
function ttNextClass(sem, slot, endMin){
  const now = new Date();
  for(let add = 0; add <= 21; add++){
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add), dow = ttDow(d);
    if(dow === 7 || ttHoliday(d)) continue;
    const hit = ttBlocks(sem, dow).find(b=>b.slot && b.slot.subjectName === slot.subjectName && (add > 0 || TT_TIMES[b.start][0] >= endMin));
    if(hit) return { date:d, block:hit };
  }
  return null;
}
function ttNextLabel(n){
  const t0 = TT_TIMES[n.block.start][0], t1 = TT_TIMES[n.block.start + n.block.len - 1][1];
  return `${ttDateLabel(n.date)} · ${ttFmt(t0).replace(":00","")} – ${ttFmt(t1).replace(":00","")}`;
}
function ttMine(s){
  const me = String(currentUser.fullName||"").toLowerCase();
  return false;   // every class a faculty member sees is already theirs, so no extra badge
}
// One distinct colour per subject (a theory paper and its lab share one colour, as on the printed routine).
const TT_PALETTE = ["#cfe8ff","#ffe0b3","#d6f5d6","#f5d0f0","#fff3b0","#ffd0d0","#d0f0ee","#e0d4ff","#e8e8c8","#ffd9ec","#c9f0ff","#f0dcc0"];
function ttBase(name){ return String(name||"").replace(/\s*\(Lab\)\s*$/i,"").trim(); }
function ttColorFor(sem, slot){
  if(slot.subjectName === "Tutorial") return "#f1f1f1";
  const names = Array.from(new Set(ttSlots(sem).filter(x=>x.subjectName!=="Tutorial").map(x=>ttBase(x.subjectName)))).sort();
  return TT_PALETTE[Math.max(0, names.indexOf(ttBase(slot.subjectName))) % TT_PALETTE.length];
}
function ttCode(s){ return s.subjectCode ? ` [${escapeHtml(String(s.subjectCode).replace(/^[A-Za-z]/,""))}]` : ""; }

// The classes of one day as simple "time + class" rows (used for Today, and for each day on a phone).
function ttListHtml(sem, day, edit, live){
  const rows = []; let recessDone = false;
  const nowMin = new Date().getHours()*60 + new Date().getMinutes();
  ttBlocks(sem, day).forEach(bl=>{
    if(bl.start >= 4 && !recessDone){ rows.push(`<div class="tt-row"><div class="tt-time">1 PM<br>– 2 PM</div><div class="tt-card tt-recess">🍽 Recess</div></div>`); recessDone = true; }
    const t0 = TT_TIMES[bl.start][0], t1 = TT_TIMES[bl.start + bl.len - 1][1];
    const time = `${ttFmt(t0).replace(":00","")}<br>– ${ttFmt(t1).replace(":00","")}`;
    const now = live && nowMin >= t0 && nowMin < t1;
    const editBtn = edit ? `<button type="button" class="btn btn-sm tt-edit" data-tt-cell="${day}|${bl.start}|${bl.len}" title="Edit">${bl.slot?"✏️":"＋"}</button>` : "";
    if(!bl.slot) rows.push(`<div class="tt-row"><div class="tt-time">${time}</div><div class="tt-card tt-free">Free<span style="flex:1"></span>${editBtn}</div></div>`);
    else rows.push(`<div class="tt-row"><div class="tt-time">${time}</div>
      <div class="tt-card" style="background:${ttColorFor(sem, bl.slot)};${now?"box-shadow:0 0 0 2px #22a05a;":""}">
        <div style="flex:1;min-width:0;">
          <div class="tt-subj">${escapeHtml(bl.slot.subjectName)}${ttCode(bl.slot)}${now?` <span class="tt-badge">NOW</span>`:""}</div>
          <div class="tt-meta">${bl.slot.faculty?`👨‍🏫 ${escapeHtml(bl.slot.faculty)}`:""}</div>
          ${now && bl.slot.subjectCode ? (()=>{ const n = ttNextClass(sem, bl.slot, t1); return n ? `<div class="tt-next">⏭ Next class: <b>${escapeHtml(ttNextLabel(n))}</b></div>` : ""; })() : ""}
        </div>${editBtn}</div></div>`);
  });
  return rows.join("");
}

// Desktop week table, laid out like the printed class routine: 2-hour classes are merged into one box.
function ttGridHtml(sem, edit){
  const cell = (d, bl) => {
    const attr = edit ? `data-tt-cell="${d}|${bl.start}|${bl.len}" style="cursor:pointer;` : `style="`;
    if(!bl.slot) return `<td colspan="${bl.len}" ${attr}" class="tt-empty">${edit?"＋":""}</td>`;
    const tut = bl.slot.subjectName === "Tutorial";
    return `<td colspan="${bl.len}" ${attr}background:${ttColorFor(sem, bl.slot)};">
      <div class="tt-gsubj" ${tut?'style="font-style:italic;font-weight:400;color:#666;"':""}>${escapeHtml(bl.slot.subjectName)}${tut?"":ttCode(bl.slot)}</div>
      ${tut?"":`<div class="tt-gmeta">${escapeHtml(bl.slot.faculty||"")}</div>`}</td>`;
  };
  const head = `<tr><th>Day / Time</th>${TT_PERIODS.slice(0,3).map(p=>`<th>${p[1]}</th>`).join("")}<th class="tt-recess-h">1:00 – 2:00</th>${TT_PERIODS.slice(3).map(p=>`<th>${p[1]}</th>`).join("")}</tr>`;
  const body = TT_DAYS.map(([d,name],i)=>{
    const blocks = ttBlocks(sem, d), before = blocks.filter(b=>b.start<=3), after = blocks.filter(b=>b.start>=4);
    return `<tr><td class="tt-day">${name}</td>${before.map(b=>cell(d,b)).join("")}${i===0?`<td class="tt-recess-col" rowspan="${TT_DAYS.length}"><span>R E C E S S</span></td>`:""}${after.map(b=>cell(d,b)).join("")}</tr>`;
  }).join("");
  const room = (ttSlots(sem).find(x=>x.room)||{}).room;
  return `<table class="tt-grid"><caption>Class Routine · ${ordinalSuffix(sem)} Semester${room?` · Room ${escapeHtml(room)}`:""}</caption><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function renderTimetable(){
  const sem = (isAdmin() ? viewSem() : currentSemester()), edit = isHod();
  const mode = ["week","tomorrow"].includes(state.ttMode) ? state.ttMode : "today", slots = ttSlots(sem);
  const todayDow = (new Date().getDay() + 6) % 7 + 1;                 // Mon=1 … Sun=7, picked automatically from the date
  const day = state.ttDay || (todayDow === 7 ? 1 : todayDow);
  const nowD = new Date(), tomD = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + 1), tomDow = ttDow(tomD);
  const hol = ttHoliday(nowD), tomHol = ttHoliday(tomD);
  const weekStart = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() - (todayDow === 7 ? -1 : todayDow - 1));   // Monday of this week (next Monday on a Sunday)
  const dateOfDay = d => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + d - 1);
  const room = (ttSlotsAll(sem).find(x=>x.room)||{}).room;
  const mineOnly = isFaculty();
  const empty = mineOnly ? `<div class="panel" style="padding:20px;text-align:center;color:var(--text-dim);">You have no classes in this timetable.</div>` : `<div class="panel" style="padding:20px;text-align:center;color:var(--text-dim);">No timetable has been set for this semester yet.</div>`;

  let main;
  if(!slots.length) main = empty;
  else if(mode === "today"){
    main = todayDow === 7
      ? `<h3 style="margin:4px 0 10px;">${ttDateLabel(nowD)}</h3><div class="panel" style="padding:20px;text-align:center;">🌴 No classes on Sunday.</div>`
      : `<h3 style="margin:4px 0 10px;">${ttDateLabel(nowD)}</h3>${hol ? `<div class="panel" style="padding:20px;text-align:center;">🎉 <b>${escapeHtml(hol.name)}</b><div class="sub">No classes today.</div></div>` : `<div class="tt-list">${ttListHtml(sem, todayDow, edit, true)}</div>`}`;
  } else if(mode === "tomorrow"){
    main = tomDow === 7
      ? `<h3 style="margin:4px 0 10px;">${ttDateLabel(tomD)}</h3><div class="panel" style="padding:20px;text-align:center;">🌴 No classes on Sunday.</div>`
      : `<h3 style="margin:4px 0 10px;">${ttDateLabel(tomD)}</h3>${tomHol ? `<div class="panel" style="padding:20px;text-align:center;">🎉 <b>${escapeHtml(tomHol.name)}</b><div class="sub">No classes.</div></div>` : `<div class="tt-list">${ttListHtml(sem, tomDow, edit, false)}</div>`}`;
  } else {
    main = `<div class="tt-desktop panel" style="overflow-x:auto;padding:10px;">${ttGridHtml(sem, edit)}</div>
      <div class="tt-mobile">
        <div class="tt-tabs">${TT_DAYS.map(([d,n])=>`<button type="button" class="tt-tab ${d===day?"active":""}" data-tt-day="${d}">${n.slice(0,3)}${d===todayDow?`<span class="tt-dot"></span>`:""}</button>`).join("")}</div>
        <h3 style="margin:4px 0 10px;">${ttDateLabel(dateOfDay(day))}</h3>
        <div class="tt-list">${ttListHtml(sem, day, edit, day===todayDow)}</div>
      </div>`;
  }
  const holidays = (DB.holidays||[]).filter(h=>!h.deleted).sort((a,b)=>a.date.localeCompare(b.date));
  return `
  <div class="section-title"><h2>🗓️ Timetable</h2></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center;">
    <button type="button" class="btn ${mode==="today"?"btn-gold":""}" data-tt-mode="today">📅 Today</button>
    <button type="button" class="btn ${mode==="tomorrow"?"btn-gold":""}" data-tt-mode="tomorrow">➡️ Tomorrow</button>
    <button type="button" class="btn ${mode==="week"?"btn-gold":""}" data-tt-mode="week">🗓 Week</button>
    ${mineOnly ? acChip(`👤 ${currentUser.fullName} — your timetable`, "ok") : ""}${acChip(`${ordinalSuffix(sem)} Sem`)}${room?acChip(`🏫 Room ${room}`):""}${edit && slots.length ? `<button type="button" class="btn btn-sm" id="ttRoomEdit" title="Change room">✏️ Room</button>` : ""}
    <span style="flex:1"></span>
    ${edit && !slots.length && ACTIVE_BATCH==="main" && sem===6 ? `<button type="button" class="btn btn-sm btn-primary" id="ttLoad6">📋 Load 6th Sem timetable</button>` : ""}
  </div>
  ${main}
  ${edit && slots.length ? `<p class="sub" style="text-align:left;">Tap a class (or ＋) to set or change it.</p>` : ""}
  <h3 style="margin:18px 0 8px;">📅 Holidays</h3>
  <div class="panel" style="padding:12px;">
    ${holidays.map(h=>`<div class="settings-row"><span class="lbl">${escapeHtml(h.name)}<small>${escapeHtml(h.date)}</small></span>${edit?`<button type="button" class="btn btn-sm btn-outline-danger" data-tt-delhol="${h.id}">🗑️</button>`:""}</div>`).join("") || `<div style="color:var(--text-dim);font-size:13px;">No holidays added.</div>`}
    ${edit ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><input type="date" class="field-input" id="ttHolDate" style="max-width:170px;"><input class="field-input" id="ttHolName" placeholder="Holiday name" style="max-width:220px;"><button type="button" class="btn btn-sm btn-primary" id="ttHolAdd">➕ Add</button></div>` : ""}
  </div>`;
}

/* ---------- Mark Attendance: pick the subject from the timetable by day and time ---------- */
function ttSubjectNow(){
  const sem = viewSem();
  if(sem !== currentSemester() || !ttSlots(sem).length) return null;
  const now = new Date(), dow = (now.getDay() + 6) % 7 + 1, m = now.getHours()*60 + now.getMinutes();
  if(dow === 7) return null;
  const blocks = ttBlocks(sem, dow).filter(b=>b.slot && b.slot.subjectCode);
  const end = b => TT_TIMES[b.start + b.len - 1][1];
  // the class running now; otherwise the one that has just ended (attendance is usually marked after class); otherwise the first of the day
  const pick = blocks.find(b=>m >= TT_TIMES[b.start][0] && m < end(b)) || blocks.filter(b=>end(b) <= m).pop() || blocks[0];
  return pick ? pick.slot.subjectCode : null;
}
// Returns true if the subject changed. Never touches a subject the user chose by hand, a record being edited, or another date.
function applyAutoSubject(){
  if(state.editingRecord || state.today.subjectManual || state.today.date !== acToday()) return false;
  const code = ttSubjectNow(); if(!code || code === state.today.subjectCode) return false;
  const sub = findSubject(code); if(!sub || !pickerSubjects().includes(sub)) return false;
  state.today.subjectCode = code;
  if(!state.today.facultyManual) state.today.faculty = sub.faculty || "";
  state.today.subjectAuto = true;
  return true;
}
// Every 30 s on the Attendance page: follow the timetable, but only while nobody has been marked present yet,
// so a class that is half-marked is never switched to the next subject.
setInterval(()=>{
  if(typeof currentUser === "undefined" || !currentUser || state.view !== "attendance") return;
  if(activeStudents().some(s=>state.today.marks[s.id] === "present")) return;
  if(applyAutoSubject()){ DB.settings.lastSubjectCode = state.today.subjectCode; renderView(); toast("Subject changed as per timetable","info"); }
}, 30000);

function bindTimetableEvents(){
  const redraw = ()=>{ saveDB(DB); renderView(); };
  document.querySelectorAll("[data-tt-mode]").forEach(b=> b.onclick = ()=>{ state.ttMode = b.dataset.ttMode; renderView(); });
  document.querySelectorAll("[data-tt-day]").forEach(b=> b.onclick = ()=>{ state.ttDay = Number(b.dataset.ttDay); renderView(); });
  const re = document.getElementById("ttRoomEdit");
  if(re) re.onclick = async ()=>{
    const sem = viewSem(), r = await textModal({ title:"Room number", label:"Room for this timetable (e.g. F-09)", value:(ttSlots(sem).find(x=>x.room)||{}).room || "" });
    if(!r) return;
    ttSlots(sem).forEach(x=>{ x.room = r.value; x.updatedAt = Date.now(); });
    addLog(`Timetable room set: ${r.value}`); redraw();
  };
  const l6 = document.getElementById("ttLoad6");
  if(l6) l6.onclick = ()=>{ ttLoadSem6(); addLog("6th Sem timetable loaded"); toast("Timetable loaded","success"); redraw(); };
  document.querySelectorAll("[data-tt-cell]").forEach(td=> td.onclick = ()=>{
    const [day, period, len = 1] = td.dataset.ttCell.split("|").map(Number), sem = viewSem(), cur = ttSlot(sem, day, period);
    const subs = semSubjects(sem), dayName = TT_DAYS.find(d=>d[0]===day)[1];
    const m = acModal(`<h3>${dayName} · ${TT_PERIODS.find(p=>p[0]===period)[1]}</h3>
      <div class="field"><label>Class</label><select class="field-input" id="ttSub"><option value="">— empty —</option><option value="__tutorial" ${cur&&cur.subjectName==="Tutorial"?"selected":""}>Tutorial</option>${subs.map(x=>`<option value="${escapeHtml(x.code)}" ${cur&&cur.subjectCode===x.code?"selected":""}>${escapeHtml(x.code)} — ${escapeHtml(x.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Teacher</label><input class="field-input" id="ttFac" value="${escapeHtml(cur?cur.faculty:"")}"></div>
      ${len===1 && period<TT_PERIODS.length && period!==3 ? `<label class="remember-row"><input type="checkbox" id="ttNext"> Also fill the next period (for 2-hour labs)</label>` : ""}
      ${len>1 ? `<p class="sub" style="text-align:left;">This change applies to all ${len} periods of this class.</p>` : ""}
      <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="ttSave">Save</button></div>`);
    m.querySelector("#ttSub").onchange = e=>{ const s = findSubject(e.target.value); if(s && !m.querySelector("#ttFac").value) m.querySelector("#ttFac").value = s.faculty || ""; };
    m.querySelector("#ttSave").onclick = ()=>{
      const v = m.querySelector("#ttSub").value, nextOn = m.querySelector("#ttNext") && m.querySelector("#ttNext").checked;
      const targets = len > 1 ? Array.from({length:len},(_,i)=>period+i) : nextOn ? [period, period+1] : [period];
      targets.forEach(p=>{
        if(!v) ttClear(sem, day, p);
        else { const s = findSubject(v); ttPut(sem, day, p, { subjectCode: v==="__tutorial"?"":v, subjectName: v==="__tutorial"?"Tutorial":s.name, faculty:m.querySelector("#ttFac").value.trim(), room:(cur&&cur.room) || (ttSlots(sem)[0]||{}).room || "" }); }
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
