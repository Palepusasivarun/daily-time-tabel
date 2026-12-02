/* Shared pieces reused by several views */
const EDIT_ICON = () => ICON("M4 20h4L19 9l-4-4L4 16z", 16);

const Shared = {
  reminderBanners() {
    return Logic.reminders().map((s) => {
      const { range, why, kind } = Logic.streakText(s);
      const lead = s.daysUntil === 0 ? "Now" : s.daysUntil;
      const unit = s.daysUntil === 0 ? "" : s.daysUntil === 1 ? "day to go" : "days to go";
      return `<div class="alert" role="alert">
        <div class="big">${lead}<small>${unit}</small></div>
        <div><strong>${esc(kind)} · ${s.length} continuous days off</strong>
        <span class="muted">${esc(range)} (${esc(why)}). Plan ahead for it.</span></div>
      </div>`;
    }).join("");
  },

  taskRow(t) {
    const overdue = !t.done && t.due && t.due < D.today();
    return `<li class="row ${t.done ? "done" : ""}">
      <input class="check" type="checkbox" data-change="task-toggle" data-id="${t.id}" ${t.done ? "checked" : ""} aria-label="Mark ${esc(t.title)} done">
      <span class="prio ${t.priority}" title="${CONFIG.priorities[t.priority]} priority"></span>
      <div class="grow"><div class="title">${esc(t.title)}</div>
        ${t.due ? `<div class="small ${overdue ? "" : "muted"}" ${overdue ? 'style="color:var(--danger)"' : ""}>${overdue ? "Overdue: " : ""}${D.relative(t.due)}</div>` : ""}</div>
      <button class="x" data-act="task-edit" data-id="${t.id}" aria-label="Edit task">${EDIT_ICON()}</button>
    </li>`;
  }
};

VIEWS.today = {
  title: "Today",
  render() {
    const s = Store.get(), t = D.today();
    const h = new Date().getHours();
    const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const first = (s.profile.name || "").split(" ")[0] || "Varun";

    const classes = Logic.classesOn(t), now = T.nowMin();
    const next = classes.find((c) => T.toMin(c.end) > now);
    const todays = s.tasks.filter((x) => !x.done && x.due && x.due <= t);
    const open = Logic.tasksOpen().filter((x) => !todays.includes(x)).slice(0, 4);
    const ongoing = s.projects.filter((p) => p.status === "ongoing");
    const ups = Logic.upcomingEvents(5);
    const isOff = Logic.isOff(t);

    return `
    <header class="page-head hello"><div>
      <h1>Welcome, ${esc(first)}</h1>
      <p>${greet} · ${D.long(t)}</p></div>
      <span class="pill">${isOff ? "Day off today" : `${classes.length} ${classes.length === 1 ? "class" : "classes"} today`}</span>
    </header>

    ${Shared.reminderBanners()}

    <div class="grid cols-2">
      <section class="neu card">
        <h2>Up next <span class="head-actions"><button class="neu-btn btn-sm" data-act="class-add">+ Add</button><a class="link" href="#timetable">Timetable</a></span></h2>
        ${next ? `<div class="slot ${T.toMin(next.start) <= now ? "now" : ""}" style="--c:${next.color}">
            <span class="swatch"></span>
            <div class="t">${T.fmt(next.start)}<small>${T.fmt(next.end)}</small></div>
            <div><div class="title" style="font-weight:700">${esc(next.title)}</div><div class="small muted">${esc(next.room)}</div></div>
            <div class="row end"><span class="badge">${T.toMin(next.start) <= now ? "In progress" : "Starts in " + Math.max(0, T.toMin(next.start) - now) + " min"}</span>
              <button class="x" data-act="class-edit" data-id="${next.id}" aria-label="Edit class">${EDIT_ICON()}</button></div>
          </div>`
        : emptyState(isOff ? "You have the day off. Nothing scheduled." : "No more classes today.")}
      </section>

      <section class="neu card">
        <h2>Focus <a class="link" href="#focus">Open</a></h2>
        <div class="row" style="justify-content:space-between">
          <div><div style="font-size:34px;font-weight:800;font-variant-numeric:tabular-nums" id="today-time">${T.clock(Timer.state.remaining)}</div>
          <div class="muted small">${Timer.sessionsToday()} focus sessions done today</div></div>
          <button class="btn-primary" data-act="timer-toggle" id="today-timer-btn">${Timer.state.running ? "Pause" : "Start"}</button>
        </div>
      </section>

      <section class="neu card">
        <h2>Tasks <span class="head-actions"><button class="neu-btn btn-sm" data-act="task-add">+ Add</button><a class="link" href="#tasks">All tasks</a></span></h2>
        ${todays.length || open.length
          ? `<ul class="list">${[...todays, ...open].map(Shared.taskRow).join("")}</ul>`
          : emptyState("No tasks yet. Click + Add to create one.")}
      </section>

      <section class="neu card">
        <h2>Ongoing projects <span class="head-actions"><button class="neu-btn btn-sm" data-act="proj-add">+ Add</button><a class="link" href="#projects">All projects</a></span></h2>
        ${ongoing.length ? `<ul class="list">${ongoing.map((p) => {
          const pct = Logic.progress(p);
          return `<li class="row" style="align-items:center"><div class="grow">
            <div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="title">${esc(p.title)}</span><span class="small muted">${pct}%</span></div>
            <div class="bar"><i style="width:${pct}%"></i></div></div>
            <button class="x" data-act="proj-edit" data-id="${p.id}" aria-label="Edit project">${EDIT_ICON()}</button></li>`;
        }).join("")}</ul>` : emptyState("No projects yet. Click + Add to create one.")}
      </section>

      <section class="neu card span-2">
        <h2>Coming up <span class="head-actions"><button class="neu-btn btn-sm" data-act="event-add">+ Add</button><a class="link" href="#calendar">Calendar</a></span></h2>
        ${ups.length ? `<ul class="list">${ups.map((e) => {
          const ty = CONFIG.eventTypes[e.type] || {};
          return `<li class="ev row" style="--c:${ty.color}"><span class="bar-c"></span><div class="grow"><div class="title" style="font-weight:600">${esc(e.title)}</div>
            <div class="when">${D.short(e.date)}${e.end ? " to " + D.short(e.end) : ""} · ${D.relative(e.date)}</div></div><span class="badge">${esc(ty.label || e.type)}</span>
            <button class="x" data-act="event-edit" data-id="${e.id}" aria-label="Edit date">${EDIT_ICON()}</button></li>`;
        }).join("")}</ul>` : emptyState("Nothing scheduled. Add dates in the calendar.")}
      </section>
    </div>`;
  },
  mount() {
    // live-update the small timer card without re-rendering the page
    return Timer.subscribe(() => {
      const t = $("#today-time"), b = $("#today-timer-btn");
      if (t) t.textContent = T.clock(Timer.state.remaining);
      if (b) b.textContent = Timer.state.running ? "Pause" : "Start";
    });
  }
};

Actions["timer-toggle"] = () => (Timer.state.running ? Timer.pause() : Timer.start());
