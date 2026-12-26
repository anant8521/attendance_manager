/* =========================================================
   ACADEMIC CALENDAR — SBTE Bihar calendar 2026-27 (even semester) and the
   Bihar Government holiday list for 2027, as one calendar everybody can open.

   • Holidays and vacations switch the timetable to "no classes" for those days
     and stop the next-class date landing on them.
   • The semester-enrolment window shows on the Enrollment page.
   • Admin can add or delete entries; students only read.
   The official entries are added once (fixed ids, so nothing is ever duplicated).
========================================================= */
const CAL_SEED_VERSION = "2026-27.1";
const CAL_TYPES = {
  holiday:   ["Holiday",    "#f4c542"],
  vacation:  ["Vacation",   "#5aa0f2"],
  test:      ["Class Test", "#8e6bd8"],
  enrolment: ["Enrolment",  "#22a05a"],
  semester:  ["Semester",   "#14a3a3"],
  event:     ["Event",      "#f08a3c"]
};
// [id, type, start, end, title, note]
const CAL_OFFICIAL = [
  // --- SBTE Bihar academic calendar 2026-27, even semester (2nd, 4th & 6th)
  ["s01","semester","2026-12-23","2026-12-23","Academic session starts — 2nd, 4th & 6th Semester classes begin","Library books, student details, lesson plans, course outcomes and class timetables"],
  ["s04","test","2027-01-29","2027-01-30","1st Class Test — 2nd, 4th & 6th Semester",""],
  ["s05","event","2027-02-03","2027-02-03","1st Class Test marks displayed; students needing extra classes identified",""],
  ["s06","event","2027-02-05","2027-02-05","HODs submit remedial-class plan to the Dean",""],
  ["s07","enrolment","2027-02-08","2027-02-13","Semester enrolment",""],
  ["s08","test","2027-02-19","2027-02-20","2nd Class Test — 2nd, 4th & 6th Semester",""],
  ["s09","event","2027-02-24","2027-02-24","2nd Class Test marks displayed; weak students identified",""],
  ["s10","event","2027-02-26","2027-02-26","HODs submit remedial-class plan to the Dean",""],
  ["s11","event","2027-02-28","2027-02-28","National Science Day",""],
  ["s12","test","2027-03-12","2027-03-13","3rd Class Test — 2nd, 4th & 6th Semester",""],
  ["s13","event","2027-03-17","2027-03-17","3rd Class Test marks displayed; weak students identified",""],
  ["s14","event","2027-03-19","2027-03-19","HODs submit remedial-class plan to the Dean",""],
  ["s15","event","2027-03-01","2027-04-30","Alumni Meet and Institute-Industry interaction","Between March and April, as decided by the institute"],
  ["s16","event","2027-04-01","2027-04-30","PTM (Parent-Teacher Meeting) with attendance and class-test reports","Date to be decided by the institute in April"],
  ["s17","test","2027-04-09","2027-04-10","4th Class Test — 2nd, 4th & 6th Semester",""],
  ["s18","event","2027-04-13","2027-04-13","4th Class Test marks displayed; weak students identified",""],
  ["s19","semester","2027-05-26","2027-05-26","3rd & 5th (odd) Semester classes begin",""],
  ["s20","event","2027-05-27","2027-05-31","Relieving letters for summer internship (3rd & 5th Semester)",""],
  ["s21","vacation","2026-12-28","2026-12-31","Winter vacation","Shown in blue on the SBTE calendar"],
  // --- holidays (Bihar Government list for 2027 + SBTE calendar)
  ["h00","holiday","2026-12-25","2026-12-26","Christmas",""],
  ["h01","holiday","2027-01-01","2027-01-01","New Year",""],
  ["h02","holiday","2027-01-15","2027-01-15","Guru Gobind Singh Jayanti / Makar Sankranti",""],
  ["h03","holiday","2027-01-24","2027-01-24","Shab-e-Barat","Sunday"],
  ["h04","holiday","2027-01-26","2027-01-26","Republic Day",""],
  ["h05","holiday","2027-02-11","2027-02-11","Basant Panchami / Saraswati Puja",""],
  ["h06","holiday","2027-02-20","2027-02-20","Sant Ravidas Jayanti",""],
  ["h07","holiday","2027-03-06","2027-03-06","Mahashivratri",""],
  ["h08","holiday","2027-03-10","2027-03-10","Eid-ul-Fitr (Eid)",""],
  ["h09","holiday","2027-03-22","2027-03-25","Bihar Diwas / Holika Dahan / Holi",""],
  ["h10","holiday","2027-03-26","2027-03-26","Good Friday",""],
  ["h11","holiday","2027-04-14","2027-04-14","Samrat Ashoka Jayanti / Dr. B. R. Ambedkar Jayanti",""],
  ["h12","holiday","2027-04-15","2027-04-15","Ram Navami",""],
  ["h13","holiday","2027-04-19","2027-04-19","Mahavir Jayanti",""],
  ["h14","holiday","2027-04-23","2027-04-23","Veer Kunwar Singh Jayanti",""],
  ["h15","holiday","2027-05-01","2027-05-01","May Day / Shram Diwas",""],
  ["h16","holiday","2027-05-14","2027-05-14","Janaki Navami",""],
  ["h17","holiday","2027-05-17","2027-05-17","Eid-ul-Zuha (Bakrid)",""],
  ["h18","holiday","2027-05-20","2027-05-20","Buddha Purnima",""],
  ["h19","vacation","2027-06-01","2027-06-30","Summer vacation (internship / major project) · Muharram · Kabir Jayanti",""],
  ["h20","holiday","2027-07-25","2027-07-25","Chehallum","Sunday"],
  ["h21","holiday","2027-08-15","2027-08-15","Independence Day / Prophet Muhammad's Birthday","Sunday"],
  ["h22","holiday","2027-08-17","2027-08-17","Raksha Bandhan",""],
  ["h23","holiday","2027-08-25","2027-08-25","Shri Krishna Janmashtami",""],
  ["h24","holiday","2027-10-02","2027-10-02","Mahatma Gandhi Jayanti",""],
  ["h25","holiday","2027-10-06","2027-10-10","Durga Puja",""],
  ["h26","holiday","2027-10-28","2027-11-06","Diwali / Chitragupta Puja / Bhai Dooj and Chhath Puja",""],
  ["h27","holiday","2027-11-14","2027-11-14","Guru Nanak Jayanti / Kartik Purnima","Sunday"],
  ["h28","vacation","2027-12-25","2027-12-31","Christmas holiday / Winter vacation",""]
];
// Not tied to one date — shown as a checklist on the calendar page.
const CAL_RECURRING = [
  ["Verification of lesson plans and teachers' diaries by HODs, Dean and Principal","Monthly"],
  ["Attendance displayed to students and verified by HODs","Fortnightly"],
  ["Attendance and result report to parents / guardians (PTM)","Monthly"],
  ["Expert lecture and IQAC meeting","Monthly"],
  ["Webinar / seminar / debate / quiz","Every Saturday"],
  ["Dean's academic interaction with faculty and students","Every Saturday"],
  ["One-day technical excursion","At least once in a semester"],
  ["Value-added courses (NPTEL / Moocs / Cisco / Spoken Tutorial / KYP / Nasscom)","Throughout the semester"]
];

function seedAcademicCalendar(){
  if(DB.calendarSeed === CAL_SEED_VERSION) return;
  DB.calendar = DB.calendar || [];
  const have = new Set(DB.calendar.map(e=>e.id));
  CAL_OFFICIAL.forEach(([id,type,start,end,title,note])=>{
    const key = "cal"+CAL_SEED_VERSION.replace(/\W/g,"")+"_"+id;
    if(!have.has(key)) DB.calendar.push({ id:key, type, start, end, title, note, official:true, updatedAt:1 });
  });
  DB.calendarSeed = CAL_SEED_VERSION;
  saveDB(DB);
}

/* ---------- date helpers (local dates, never UTC) ---------- */
const CAL_MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const CAL_MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const CAL_WD = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
function calIso(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function calDate(iso){ const [y,m,d] = iso.split("-").map(Number); return new Date(y, m-1, d); }
function calDay(iso){ const d = calDate(iso); return `${d.getDate()} ${CAL_MON[d.getMonth()]}`; }
function calRange(e){
  const a = calDate(e.start), b = calDate(e.end || e.start);
  if(e.start === (e.end||e.start)) return `${CAL_WD[a.getDay()]}, ${a.getDate()} ${CAL_MON[a.getMonth()]} ${a.getFullYear()}`;
  const sameYear = a.getFullYear() === b.getFullYear();
  return `${a.getDate()} ${CAL_MON[a.getMonth()]}${sameYear?"":" "+a.getFullYear()} – ${b.getDate()} ${CAL_MON[b.getMonth()]} ${b.getFullYear()}`;
}
function calEvents(){ return (DB.calendar||[]).filter(e=>!e.deleted).sort((a,b)=>a.start.localeCompare(b.start) || (a.end||a.start).localeCompare(b.end||b.start) || a.title.localeCompare(b.title)); }
function calCovers(e, iso){ return iso >= e.start && iso <= (e.end || e.start); }
// A holiday or vacation covering this date (YYYY-MM-DD), or null.
function calHoliday(iso){ return (DB.calendar||[]).find(e=>!e.deleted && (e.type === "holiday" || e.type === "vacation") && calCovers(e, iso)) || null; }
function calDaysFrom(iso){ const t = new Date(); return Math.round((calDate(iso) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); }
function calWhen(e){
  const s = calDaysFrom(e.start), en = calDaysFrom(e.end || e.start);
  if(en < 0) return "";
  if(s < 0) return "On now";
  if(s === 0) return en === 0 ? "Today" : "Starts today";
  return s === 1 ? "Tomorrow" : `in ${s} days`;
}
// Banner for the Enrollment page.
function calEnrolmentNote(){
  const e = calEvents().find(x=>x.type === "enrolment" && calDaysFrom(x.end || x.start) >= 0);
  if(!e) return "";
  const w = calWhen(e);
  return `<div class="note-strip" style="margin-top:0;">📅 <span><b>${escapeHtml(e.title)}</b>: ${escapeHtml(calRange(e))}${w?` · ${w}`:""}</span></div>`;
}

/* ---------- page ---------- */
const calTag = t => `<span class="cal-tag" style="background:${CAL_TYPES[t][1]}33;border-color:${CAL_TYPES[t][1]};">${CAL_TYPES[t][0]}</span>`;

function renderCalendar(){
  const view = state.calView === "month" ? "month" : "list", filter = state.calFilter || "all";
  const todayIso = calIso(new Date()), all = calEvents();
  const nextEv = all.find(e=>e.type !== "holiday" && e.type !== "vacation" && (e.end||e.start) >= todayIso);
  const nextHol = all.find(e=>(e.type === "holiday" || e.type === "vacation") && (e.end||e.start) >= todayIso);
  const chip = (id, label) => `<button type="button" class="btn btn-sm ${filter===id?"btn-gold":""}" data-cal-filter="${id}">${label}</button>`;
  return `
  <div class="section-title"><h2>📆 Academic Calendar</h2>
    ${isAdmin() ? `<button type="button" class="btn btn-primary btn-sm" id="calAdd">➕ Add</button>` : ""}</div>
  <p class="sub" style="text-align:left;margin:0 0 12px;">SBTE Bihar Academic Calendar 2026-27 (even semester) and the Bihar Government holiday list for 2027.</p>
  <div class="cal-next">
    ${nextEv ? `<div class="cal-next-card"><div class="cal-next-k">⏭ Next</div><b>${escapeHtml(nextEv.title)}</b><div>${escapeHtml(calRange(nextEv))} · ${calWhen(nextEv)}</div></div>` : ""}
    ${nextHol ? `<div class="cal-next-card" style="border-color:#f4c542;"><div class="cal-next-k">🎉 Next holiday</div><b>${escapeHtml(nextHol.title)}</b><div>${escapeHtml(calRange(nextHol))} · ${calWhen(nextHol)}</div></div>` : ""}
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 10px;align-items:center;">
    <button type="button" class="btn ${view==="list"?"btn-gold":""}" data-cal-view="list">☰ List</button>
    <button type="button" class="btn ${view==="month"?"btn-gold":""}" data-cal-view="month">▦ Month</button>
  </div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
    ${chip("all","All")}${Object.keys(CAL_TYPES).map(t=>chip(t, CAL_TYPES[t][0])).join("")}
  </div>
  ${view === "month" ? calMonthHtml(filter) : calListHtml(filter)}
  <h3 style="margin:22px 0 8px;">🔁 Regular activities</h3>
  <div class="panel" style="padding:6px 14px;">${CAL_RECURRING.map(([t,w])=>`<div class="settings-row"><span class="lbl">${escapeHtml(t)}</span><span class="cal-tag">${escapeHtml(w)}</span></div>`).join("")}</div>
  <div class="note-strip" style="margin-top:14px;">📝 <span>If an activity falls on a holiday, the next working day is taken. Attendance below 75% is told to students and parents every month.</span></div>`;
}

function calListHtml(filter){
  const todayIso = calIso(new Date());
  let list = calEvents().filter(e=>filter === "all" || e.type === filter);
  const past = list.filter(e=>(e.end||e.start) < todayIso), upcoming = list.filter(e=>(e.end||e.start) >= todayIso);
  const showPast = !!state.calPast;
  const shown = showPast ? list : upcoming;
  let html = past.length ? `<button type="button" class="btn btn-sm" id="calTogglePast" style="margin-bottom:10px;">${showPast?"Hide":"Show"} past (${past.length})</button>` : "";
  if(!shown.length) return html + `<div class="panel" style="padding:20px;text-align:center;color:var(--text-dim);">Nothing coming up here.</div>`;
  let month = "";
  shown.forEach(e=>{
    const a = calDate(e.start), m = `${CAL_MONTHS[a.getMonth()]} ${a.getFullYear()}`, isPast = (e.end||e.start) < todayIso;
    if(m !== month){ month = m; html += `<h3 class="cal-month">${m}</h3>`; }
    const w = calWhen(e);
    html += `<div class="cal-row ${isPast?"cal-past":""}" style="border-left-color:${CAL_TYPES[e.type][1]};">
      <div class="cal-date"><b>${a.getDate()}</b><span>${CAL_WD[a.getDay()]}</span></div>
      <div class="cal-body"><div class="cal-title">${escapeHtml(e.title)}</div>
        <div class="cal-meta">${calTag(e.type)} <span>${escapeHtml(calRange(e))}</span>${w?` <b class="cal-when">${w}</b>`:""}</div>
        ${e.note ? `<div class="cal-note">${escapeHtml(e.note)}</div>` : ""}</div>
      ${isAdmin() ? `<button type="button" class="btn btn-sm btn-outline-danger" data-cal-del="${e.id}" aria-label="Delete">🗑️</button>` : ""}
    </div>`;
  });
  return html;
}

function calMonthHtml(filter){
  const now = new Date(), key = state.calMonth || `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const [y, mo] = key.split("-").map(Number), first = new Date(y, mo-1, 1), days = new Date(y, mo, 0).getDate();
  const lead = (first.getDay() + 6) % 7, todayIso = calIso(now), evs = calEvents().filter(e=>filter === "all" || e.type === filter);
  const sel = state.calDay || "";
  let cells = "";
  for(let i = 0; i < lead; i++) cells += `<div class="cal-cell cal-blank"></div>`;
  for(let d = 1; d <= days; d++){
    const iso = `${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`, here = evs.filter(e=>calCovers(e, iso));
    const sunday = new Date(y, mo-1, d).getDay() === 0, top = here.find(e=>e.type==="holiday"||e.type==="vacation") || here[0];
    cells += `<button type="button" class="cal-cell ${iso===todayIso?"cal-today":""} ${iso===sel?"cal-sel":""} ${sunday?"cal-sun":""}" data-cal-day="${iso}" style="${top?`background:${CAL_TYPES[top.type][1]}${top.type==="holiday"||top.type==="vacation"?"88":"55"};`:""}">
      <span>${d}</span>${here.length>1?`<i>${here.length}</i>`:""}</button>`;
  }
  const prev = new Date(y, mo-2, 1), next = new Date(y, mo, 1), k = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  const dayEvents = sel ? evs.filter(e=>calCovers(e, sel)) : [];
  return `<div class="panel" style="padding:12px;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
      <button type="button" class="btn btn-sm" data-cal-month="${k(prev)}">‹</button><b>${CAL_MONTHS[mo-1]} ${y}</b><button type="button" class="btn btn-sm" data-cal-month="${k(next)}">›</button></div>
    <div class="cal-grid">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(w=>`<div class="cal-wd">${w}</div>`).join("")}${cells}</div>
    <div class="cal-legend">${Object.keys(CAL_TYPES).map(t=>`<span><i style="background:${CAL_TYPES[t][1]}"></i>${CAL_TYPES[t][0]}</span>`).join("")}</div>
  </div>
  ${sel ? `<h3 style="margin:14px 0 8px;">${escapeHtml(calRange({start:sel}))}</h3>${dayEvents.length ? dayEvents.map(e=>`<div class="cal-row" style="border-left-color:${CAL_TYPES[e.type][1]};"><div class="cal-body"><div class="cal-title">${escapeHtml(e.title)}</div><div class="cal-meta">${calTag(e.type)} <span>${escapeHtml(calRange(e))}</span></div>${e.note?`<div class="cal-note">${escapeHtml(e.note)}</div>`:""}</div></div>`).join("") : `<div class="panel" style="padding:14px;color:var(--text-dim);">Nothing on this day.</div>`}` : `<p class="sub" style="text-align:left;">Tap a date to see what is on.</p>`}`;
}

function bindCalendarEvents(){
  const redraw = ()=> renderView();
  document.querySelectorAll("[data-cal-view]").forEach(b=> b.onclick = ()=>{ state.calView = b.dataset.calView; redraw(); });
  document.querySelectorAll("[data-cal-filter]").forEach(b=> b.onclick = ()=>{ state.calFilter = b.dataset.calFilter; redraw(); });
  document.querySelectorAll("[data-cal-month]").forEach(b=> b.onclick = ()=>{ state.calMonth = b.dataset.calMonth; state.calDay = ""; redraw(); });
  document.querySelectorAll("[data-cal-day]").forEach(b=> b.onclick = ()=>{ state.calDay = state.calDay === b.dataset.calDay ? "" : b.dataset.calDay; redraw(); });
  const tp = document.getElementById("calTogglePast"); if(tp) tp.onclick = ()=>{ state.calPast = !state.calPast; redraw(); };
  document.querySelectorAll("[data-cal-del]").forEach(b=> b.onclick = async ()=>{
    const e = DB.calendar.find(x=>x.id === b.dataset.calDel);
    const ok = await confirmModal({ title:"Delete this entry?", message:e.title, confirmText:"Delete", danger:true });
    if(!ok) return; e.deleted = true; e.updatedAt = Date.now(); addLog(`Calendar entry deleted: ${e.title}`); saveDB(DB); redraw();
  });
  const add = document.getElementById("calAdd");
  if(add) add.onclick = ()=>{
    const m = acModal(`<h3>➕ Add to calendar</h3><div id="acErr"></div>
      <div class="field"><label>Title${reqStar()}</label><input class="field-input" id="caTitle"></div>
      <div class="field"><label>Type</label><select class="field-input" id="caType">${Object.keys(CAL_TYPES).map(t=>`<option value="${t}">${CAL_TYPES[t][0]}</option>`).join("")}</select></div>
      <div class="field"><label>From${reqStar()}</label><input class="field-input" type="date" id="caStart"></div>
      <div class="field"><label>To (leave empty for one day)</label><input class="field-input" type="date" id="caEnd"></div>
      <div class="actions"><button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="caSave">Add</button></div>`);
    m.querySelector("#caSave").onclick = ()=>{
      const title = m.querySelector("#caTitle").value.trim(), start = m.querySelector("#caStart").value, end = m.querySelector("#caEnd").value || start;
      if(!title || !start){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ Enter the title and the date.</div>`; return; }
      if(end < start){ m.querySelector("#acErr").innerHTML = `<div class="login-error">⚠️ "To" cannot be before "From".</div>`; return; }
      DB.calendar = DB.calendar || [];
      DB.calendar.push({ id:"cal"+Date.now(), type:m.querySelector("#caType").value, start, end, title, note:"", updatedAt:Date.now() });
      addLog(`Calendar entry added: ${title}`); saveDB(DB); m.remove(); redraw();
    };
  };
}
