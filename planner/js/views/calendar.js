const CA = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: D.today() };

function eventForm(e = {}) {
  openForm({
    title: e.id ? "Edit date" : "Add date",
    submit: e.id ? "Save changes" : "Add date",
    fields: [
      { name: "title", label: "Title", value: e.title, required: true },
      { name: "date", label: "Starts", type: "date", value: e.date || CA.sel, required: true },
      { name: "end", label: "Ends (leave empty for one day)", type: "date", value: e.end ?? "" },
      { name: "type", label: "Type", type: "select", value: e.type || "academic", options: Object.fromEntries(Object.entries(CONFIG.eventTypes).map(([k, v]) => [k, v.label])) }
    ],
    danger: e.id ? { label: "Delete", onClick: () => Store.update((s) => { s.events = s.events.filter((x) => x.id !== e.id); }) } : null,
    onSubmit(v) {
      if (v.end && v.end < v.date) v.end = v.date;
      Store.update((s) => {
        if (e.id) Object.assign(s.events.find((x) => x.id === e.id), v);
        else s.events.push({ id: uid(), ...v });
      });
    }
  });
}

VIEWS.calendar = {
  title: "Calendar",
  render() {
    const first = new Date(CA.y, CA.m, 1);
    const offset = (first.getDay() - CONFIG.weekStartsOn + 7) % 7;
    const start = D.add(D.iso(first), -offset);
    const today = D.today();
    const dows = Array.from({ length: 7 }, (_, i) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][(CONFIG.weekStartsOn + i) % 7]);
    const cells = Array.from({ length: 42 }, (_, i) => D.add(start, i));
    if (cells.slice(35).every((d) => D.parse(d).getMonth() !== CA.m)) cells.length = 35;

    const selEvents = Logic.eventsOn(CA.sel);
    const streaks = Logic.offStreaks(today).filter((s, i) => s.daysUntil >= 0 && (i === 0 || s.length >= 3 || s.reasons.length > 0)).slice(0, 8);

    return `${pageHead("Calendar", "Academic dates, holidays and days off", `<button class="btn-primary" data-act="event-add">Add date</button>`)}
    ${Shared.reminderBanners()}
    <div class="cal-wrap">
      <section class="neu card">
        <div class="cal-head"><h2>${D.month(CA.y, CA.m)}</h2>
          <div class="cal-nav">
            <button class="icon-btn neu-btn" data-act="cal-prev" aria-label="Previous month">${ICON("M15 18l-6-6 6-6")}</button>
            <button class="neu-btn btn-sm" data-act="cal-today">Today</button>
            <button class="icon-btn neu-btn" data-act="cal-next" aria-label="Next month">${ICON("M9 18l6-6-6-6")}</button>
          </div></div>
        <div class="cal-grid">
          ${dows.map((d) => `<div class="cal-dow">${d}</div>`).join("")}
          ${cells.map((d) => {
            const evs = Logic.eventsOn(d), inMonth = D.parse(d).getMonth() === CA.m;
            const cls = ["day", inMonth ? "" : "other", Logic.isOff(d) ? "off" : "", d === today ? "today" : "", d === CA.sel ? "sel" : ""].join(" ");
            return `<button class="${cls}" data-act="cal-pick" data-date="${d}" aria-label="${D.long(d)}${Logic.isOff(d) ? ", day off" : ""}">
              <span>${D.parse(d).getDate()}</span>
              <span class="dots">${evs.slice(0, 3).map((e) => `<i style="--c:${CONFIG.eventTypes[e.type]?.color}"></i>`).join("")}</span></button>`;
          }).join("")}
        </div>
        <div class="legend">
          ${Object.values(CONFIG.eventTypes).map((t) => `<span><i style="--c:${t.color}"></i>${t.label}</span>`).join("")}
          <span><i style="--c:var(--ink-2);opacity:.5"></i>Pressed in = day off</span>
        </div>
      </section>

      <div class="grid">
        <section class="neu card">
          <h2>${D.short(CA.sel)}</h2>
          ${selEvents.length ? `<ul class="list">${selEvents.map((e) => `<li class="ev" style="--c:${CONFIG.eventTypes[e.type]?.color}"><span class="bar-c"></span>
            <div class="grow"><div class="title" style="font-weight:600">${esc(e.title)}</div><div class="when">${CONFIG.eventTypes[e.type]?.label}${e.end ? ` · ${D.short(e.date)} to ${D.short(e.end)}` : ""}</div></div>
            <button class="neu-btn btn-sm" data-act="event-edit" data-id="${e.id}">Edit</button></li>`).join("")}</ul>`
            : emptyState(Logic.isOff(CA.sel) ? "Day off. Nothing planned." : "No dates on this day.")}
          <button class="neu-btn btn" style="margin-top:16px;width:100%" data-act="event-add">Add to this day</button>
        </section>
        <section class="neu card">
          <h2>Next breaks &amp; long weekends</h2>
          ${streaks.length ? `<ul class="list">${streaks.map((s) => { const x = Logic.streakText(s); return `<li class="row"><button class="grow" style="text-align:left" data-act="cal-jump" data-date="${s.start}"><div class="title" style="font-weight:700">${esc(x.kind)} · ${s.length} days (${esc(x.range)})</div><div class="small muted">${esc(x.why)} · ${s.daysUntil === 0 ? "Starts today" : "In " + s.daysUntil + " days"}</div></button></li>`; }).join("")}</ul>`
            : emptyState("No breaks of 2+ days coming up.")}
        </section>
      </div>
    </div>`;
  }
};

const shiftMonth = (n) => { const d = new Date(CA.y, CA.m + n, 1); CA.y = d.getFullYear(); CA.m = d.getMonth(); App.render(); };
Actions["cal-prev"] = () => shiftMonth(-1);
Actions["cal-next"] = () => shiftMonth(1);
Actions["cal-today"] = () => { const n = new Date(); CA.y = n.getFullYear(); CA.m = n.getMonth(); CA.sel = D.today(); App.render(); };
Actions["cal-pick"] = (el) => { CA.sel = el.dataset.date; App.render(); };
Actions["cal-jump"] = (el) => { const d = D.parse(el.dataset.date); CA.y = d.getFullYear(); CA.m = d.getMonth(); CA.sel = el.dataset.date; App.render(); };
Actions["event-add"] = () => eventForm();
Actions["event-edit"] = (el) => eventForm(Store.get().events.find((e) => e.id === el.dataset.id));
