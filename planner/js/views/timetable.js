const TT = { tab: "schedule", day: null, simDays: [], weeks: 1 };
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const fmtPct = (p) => (p == null ? "–" : (Math.round(p * 10) / 10).toString().replace(/\.0$/, "") + "%");

/* ---------------- class & subject forms ---------------- */
function classForm(c = {}) {
  const day = c.day ?? TT.day ?? new Date().getDay();
  const subjects = Store.get().subjects;
  openForm({
    title: c.id ? "Edit class" : "Add class",
    submit: c.id ? "Save changes" : "Add class",
    fields: [
      { name: "title", label: "Subject name", value: c.title, required: true },
      { name: "sid", label: "Counts toward attendance of", type: "select", value: c.sid || "",
        options: { "": "Nothing (not tracked)", ...Object.fromEntries(subjects.map((s) => [s.id, `${s.name} (${s.kind})`])) } },
      { name: "day", label: "Day", type: "select", value: String(day), options: Object.fromEntries(DAY_ORDER.map((d) => [d, DAY_NAMES[d]])) },
      { name: "start", label: "Starts", type: "time", value: c.start || "09:00", required: true },
      { name: "end", label: "Ends", type: "time", value: c.end || "09:50", required: true },
      { name: "room", label: "Room", value: c.room, placeholder: "Optional" }
    ],
    danger: c.id ? { label: "Delete class", onClick: () => Store.update((s) => { s.timetable = s.timetable.filter((x) => x.id !== c.id); }) } : null,
    onSubmit(v) {
      const sub = Store.get().subjects.find((s) => s.id === v.sid);
      const mins = T.toMin(v.end) - T.toMin(v.start);
      const rec = { title: v.title, day: Number(v.day), start: v.start, end: v.end, room: v.room, sid: v.sid || undefined };
      if (sub) Object.assign(rec, { code: sub.code, kind: sub.kind, color: sub.color, faculty: sub.faculty, periods: c.periods || Math.max(1, Math.round(mins / 50)) });
      Store.update((s) => {
        if (c.id) Object.assign(s.timetable.find((x) => x.id === c.id), rec);
        else s.timetable.push({ id: uid(), color: "#4f7cac", periods: 1, ...rec });
      });
      TT.day = Number(v.day);
    }
  });
}

/* ---------------- schedule tab ---------------- */
function scheduleHTML() {
  const isToday = TT.day === new Date().getDay();
  const classes = Store.get().timetable.filter((c) => c.day === TT.day).sort((a, b) => a.start.localeCompare(b.start));
  const now = T.nowMin();
  const date = D.add(D.today(), ((TT.day - D.dow(D.today())) + 7) % 7);

  return `
    <div class="chips day-tabs" role="tablist" aria-label="Day of week">
      ${DAY_ORDER.map((d) => `<button class="chip" role="tab" aria-pressed="${d === TT.day}" data-act="tt-day" data-day="${d}">${DAY_NAMES[d].slice(0, 3)}</button>`).join("")}
    </div>
    ${isToday ? "" : `<p class="muted small" style="margin:-8px 0 16px">Next ${DAY_NAMES[TT.day]}: ${D.short(date)}</p>`}
    <section class="list">
      ${classes.length ? classes.map((c) => {
        const live = isToday && T.toMin(c.start) <= now && now < T.toMin(c.end);
        const past = isToday && now >= T.toMin(c.end);
        return `<div class="slot ${live ? "now" : ""} ${past ? "past" : ""}" style="--c:${c.color}">
          <span class="swatch"></span>
          <div class="t">${T.fmt(c.start)}<small>${T.fmt(c.end)}</small></div>
          <div><div class="title" style="font-weight:700">${esc(c.title)} ${c.kind ? `<span class="badge">${esc(c.kind)}</span>` : ""}</div>
            <div class="small muted">${[c.room, c.slot, c.faculty && c.faculty.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase())].filter(Boolean).map(esc).join(" · ")}</div></div>
          <div class="row end">${live ? '<span class="badge">In progress</span>' : ""}<button class="neu-btn btn-sm" data-act="class-edit" data-id="${c.id}">Edit</button></div>
        </div>`;
      }).join("") : emptyState(`No classes on ${DAY_NAMES[TT.day]}. ${Logic.isOff(date) ? "It is a day off." : "Add one to build your week."}`)}
    </section>`;
}

/* ---------------- attendance predictor tab ---------------- */
function subjectForm(sub = {}) {
  const att = sub.id ? Logic.att(sub.id) : { attended: 0, total: 0 };
  openForm({
    title: sub.id ? "Edit subject" : "Add subject",
    submit: sub.id ? "Save changes" : "Add subject",
    fields: [
      { name: "name", label: "Subject name", value: sub.name, required: true },
      { name: "code", label: "Course code", value: sub.code, placeholder: "e.g. BACSE203" },
      { name: "kind", label: "Type", type: "select", value: sub.kind || "Theory",
        options: { Theory: "Theory", Lab: "Lab", "Soft skill": "Soft skill", Project: "Project" } },
      { name: "color", label: "Color", type: "color", value: sub.color || "#4f7cac" },
      { name: "attended", label: "Classes attended", type: "number", min: 0, value: att.attended },
      { name: "total", label: "Classes held", type: "number", min: 0, value: att.total }
    ],
    danger: sub.id ? {
      label: "Delete subject",
      onClick: () => Store.update((s) => {
        s.subjects = s.subjects.filter((x) => x.id !== sub.id);
        delete s.attendance[sub.id];
        s.timetable.forEach((c) => { if (c.sid === sub.id) delete c.sid; });
      })
    } : null,
    onSubmit(v) {
      const attended = Math.max(0, Math.floor(Number(v.attended) || 0));
      const total = Math.max(attended, Math.floor(Number(v.total) || 0));
      const id = sub.id || ((v.code || "SUB").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-") + "-" + uid().slice(0, 3));
      const rec = { id, code: v.code.trim(), name: v.name.trim(), kind: v.kind, color: v.color || "#4f7cac" };
      Store.update((s) => {
        if (sub.id) {
          Object.assign(s.subjects.find((x) => x.id === sub.id), rec);
          s.timetable.forEach((c) => {
            if (c.sid === sub.id) Object.assign(c, { title: rec.name, code: rec.code, kind: rec.kind, color: rec.color });
          });
        } else {
          s.subjects.push(rec);
        }
        s.attendance[id] = { attended, total };
      });
    }
  });
}

function predictorHTML() {
  const limit = Logic.attendanceLimit();
  const days = DAY_ORDER.filter((d) => Store.get().timetable.some((c) => c.sid && c.day === d));
  const perSid = Logic.periodsOn(TT.simDays);
  const missBySid = Object.fromEntries(Object.entries(perSid).map(([k, v]) => [k, v * TT.weeks]));
  const rows = Logic.predict(missBySid);
  const anyData = rows.some((r) => r.total > 0);
  const simulating = TT.simDays.length > 0;
  const totalMissed = Object.values(missBySid).reduce((a, b) => a + b, 0);
  const lowNow = rows.filter((r) => Logic.status(r.now) === "low").length;
  const lowAfter = rows.filter((r) => r.miss && Logic.status(r.after) === "low" && Logic.status(r.now) !== "low").length;

  const sim = `
    <section class="neu card" style="margin-bottom:var(--gap)">
      <h2>If I miss classes</h2>
      <div class="chips" role="group" aria-label="Days I might skip">
        <button class="chip" aria-pressed="${TT.simDays.length === 1 && TT.simDays[0] === new Date().getDay()}" data-act="sim-today">Today</button>
        ${days.map((d) => `<button class="chip" aria-pressed="${TT.simDays.includes(d)}" data-act="sim-day" data-day="${d}">${DAY_NAMES[d].slice(0, 3)}</button>`).join("")}
      </div>
      <div class="row" style="margin-top:18px;gap:18px;flex-wrap:wrap">
        <div class="row" style="gap:10px"><span class="muted small">For</span>
          <button class="icon-btn neu-btn" style="width:34px;height:34px" data-act="sim-weeks" data-d="-1" aria-label="Fewer weeks">−</button>
          <strong style="min-width:70px;text-align:center">${TT.weeks} week${TT.weeks === 1 ? "" : "s"}</strong>
          <button class="icon-btn neu-btn" style="width:34px;height:34px" data-act="sim-weeks" data-d="1" aria-label="More weeks">+</button></div>
        ${simulating ? `<span class="pill">${totalMissed} class periods missed${lowAfter ? `, ${lowAfter} subject${lowAfter === 1 ? "" : "s"} would drop below ${limit}%` : ", nothing drops below " + limit + "%"}</span>
        <button class="neu-btn btn-sm" data-act="sim-clear">Clear</button>`
        : `<span class="muted small">Pick the days you might skip to see the effect on every subject.</span>`}
      </div>
    </section>`;

  const row = ({ s, attended, total, miss, now, after, safe, need, safeAfter, needAfter }) => {
    const st = Logic.status(now), stAfter = Logic.status(after);
    const unit = s.kind === "Lab" ? 2 : 1;
    let advice;
    if (total === 0) advice = "Enter your attended and held counts";
    else if (miss && after != null && after < limit) advice = `After this you would need <strong>${needAfter}</strong> straight ${needAfter === 1 ? "class" : "classes"} to get back to ${limit}%`;
    else if (miss) advice = `Still safe. You could miss <strong>${safeAfter}</strong> more after that`;
    else if (st === "low") advice = `Attend the next <strong>${need}</strong> in a row to reach ${limit}%`;
    else if (safe === 0) advice = "Do not miss the next class";
    else advice = `Safe to miss <strong>${safe}</strong> more`;
    const delta = miss && now != null && after != null ? after - now : null;
    return `<article class="neu pred st-${stAfter === "none" ? "none" : miss ? stAfter : st}" style="--c:${s.color}">
      <div class="pred-name"><span class="swatch"></span>
        <div><div class="title" style="font-weight:700">${esc(s.name)}</div>
        <div class="small muted"><span class="badge">${esc(s.kind)}</span> ${esc(s.code)}</div></div></div>

      <div class="pred-rec" aria-label="Attendance record">
        <label class="small muted">Attended<input class="input num" type="number" min="0" inputmode="numeric" value="${attended}" data-change="att-set" data-id="${s.id}" data-field="attended"></label>
        <label class="small muted">Held<input class="input num" type="number" min="0" inputmode="numeric" value="${total}" data-change="att-set" data-id="${s.id}" data-field="total"></label>
      </div>

      <div class="pred-pct">
        <div class="pct-line"><strong class="pct">${fmtPct(now)}</strong>
          ${miss && total > 0 ? `<span class="arrow" aria-hidden="true">→</span><strong class="pct after">${fmtPct(after)}</strong>
          <span class="delta">${delta != null ? (delta >= 0 ? "+" : "−") + Math.abs(Math.round(delta * 10) / 10) : ""}</span>` : ""}</div>
        <div class="att-bar" role="img" aria-label="Attendance ${fmtPct(now)}, limit ${limit}%">
          <i style="width:${Math.min(100, now ?? 0)}%"></i>
          ${miss && after != null ? `<u style="left:${Math.min(100, after)}%"></u>` : ""}
          <b style="left:${limit}%" title="${limit}% limit"></b>
        </div>
        <div class="small advice">${advice}</div>
      </div>

      <div class="pred-act">
        <button class="neu-btn btn-sm" data-act="att-log" data-id="${s.id}" data-n="${unit}" data-kind="attended" title="Adds ${unit} attended and ${unit} held">Attended</button>
        <button class="neu-btn btn-sm" data-act="att-log" data-id="${s.id}" data-n="${unit}" data-kind="missed" title="Adds ${unit} held, none attended">Missed</button>
        <button class="neu-btn btn-sm" data-act="sub-edit" data-id="${s.id}">Edit</button>
      </div>
    </article>`;
  };

  return `
    ${anyData ? "" : `<div class="alert" style="border-left-color:var(--accent)"><div><strong>Add your current attendance first</strong>
      <span class="muted">Open VTOP → Attendance and type attended and held for each subject below. The predictor does the rest.</span></div></div>`}
    ${anyData && lowNow ? `<div class="alert" role="alert"><div class="big">${lowNow}<small>below ${limit}%</small></div>
      <div><strong>${lowNow === 1 ? "One subject is" : lowNow + " subjects are"} under the limit</strong><span class="muted">Check the advice on each card.</span></div></div>` : ""}
    ${sim}
    <div class="grid" style="gap:16px">${rows.map(row).join("")}</div>
    <p class="muted small" style="margin-top:18px">Limit is ${limit}% (change it in Settings). A lab block counts as 2 periods, a theory class as 1.
      The "Attended" and "Missed" buttons log a class as you go.</p>`;
}

/* ---------------- view ---------------- */
VIEWS.timetable = {
  title: "Timetable",
  render() {
    if (TT.day == null) TT.day = new Date().getDay();
    const sub = TT.tab === "schedule" ? `${DAY_NAMES[TT.day]}'s schedule` : "See how missing classes changes your attendance";
    const actionBtn = TT.tab === "schedule"
      ? `<button class="btn-primary" data-act="class-add">Add class</button>`
      : `<button class="btn-primary" data-act="sub-add">Add subject</button>`;
    return `${pageHead("Timetable", sub, actionBtn)}
    <div class="chips" style="margin-bottom:22px" role="tablist" aria-label="Timetable sections">
      <button class="chip" role="tab" aria-pressed="${TT.tab === "schedule"}" data-act="tt-tab" data-tab="schedule">Schedule</button>
      <button class="chip" role="tab" aria-pressed="${TT.tab === "predictor"}" data-act="tt-tab" data-tab="predictor">Attendance predictor</button>
    </div>
    ${TT.tab === "schedule" ? scheduleHTML() : predictorHTML()}`;
  }
};

Actions["tt-tab"] = (el) => { TT.tab = el.dataset.tab; App.render(); };
Actions["tt-day"] = (el) => { TT.day = Number(el.dataset.day); App.render(); };
Actions["class-add"] = () => classForm();
Actions["class-edit"] = (el) => classForm(Store.get().timetable.find((c) => c.id === el.dataset.id));
Actions["sub-add"] = () => subjectForm();
Actions["sub-edit"] = (el) => subjectForm(Store.get().subjects.find((s) => s.id === el.dataset.id));

Actions["sim-day"] = (el) => {
  const d = Number(el.dataset.day);
  TT.simDays = TT.simDays.includes(d) ? TT.simDays.filter((x) => x !== d) : [...TT.simDays, d];
  App.render();
};
Actions["sim-today"] = () => { const d = new Date().getDay(); TT.simDays = TT.simDays.length === 1 && TT.simDays[0] === d ? [] : [d]; App.render(); };
Actions["sim-weeks"] = (el) => { TT.weeks = Math.max(1, Math.min(20, TT.weeks + Number(el.dataset.d))); App.render(); };
Actions["sim-clear"] = () => { TT.simDays = []; TT.weeks = 1; App.render(); };

Actions["att-set"] = (el) => {
  const v = Math.max(0, Math.floor(Number(el.value) || 0));
  Store.update((s) => {
    const a = s.attendance[el.dataset.id];
    a[el.dataset.field] = v;
    if (a.attended > a.total) { if (el.dataset.field === "attended") a.total = a.attended; else a.attended = a.total; }
  });
};
Actions["att-log"] = (el) => {
  const n = Number(el.dataset.n) || 1;
  Store.update((s) => {
    const a = s.attendance[el.dataset.id];
    a.total += n; if (el.dataset.kind === "attended") a.attended += n;
  });
  toast(el.dataset.kind === "attended" ? "Logged as attended" : "Logged as missed");
};
