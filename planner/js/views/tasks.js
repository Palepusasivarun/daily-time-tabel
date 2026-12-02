const TK = { filter: "open" };

const taskFilters = {
  open:     { label: "Open",     fn: (t) => !t.done },
  today:    { label: "Due today", fn: (t) => !t.done && t.due && t.due <= D.today() },
  upcoming: { label: "Upcoming", fn: (t) => !t.done && t.due && t.due > D.today() },
  done:     { label: "Done",     fn: (t) => t.done },
  all:      { label: "All",      fn: () => true }
};

function taskForm(t = {}) {
  openForm({
    title: t.id ? "Edit task" : "Add task",
    submit: t.id ? "Save changes" : "Add task",
    fields: [
      { name: "title", label: "What needs doing?", value: t.title, required: true },
      { name: "due", label: "Due date", type: "date", value: t.due ?? "" },
      { name: "priority", label: "Priority", type: "select", value: t.priority || "med", options: CONFIG.priorities }
    ],
    danger: t.id ? { label: "Delete task", onClick: () => Store.update((s) => { s.tasks = s.tasks.filter((x) => x.id !== t.id); }) } : null,
    onSubmit(v) {
      Store.update((s) => {
        if (t.id) Object.assign(s.tasks.find((x) => x.id === t.id), v);
        else s.tasks.unshift({ id: uid(), done: false, ...v });
      });
    }
  });
}

VIEWS.tasks = {
  title: "Tasks",
  render() {
    const all = Store.get().tasks;
    const f = taskFilters[TK.filter];
    const prioRank = { high: 0, med: 1, low: 2 };
    const list = all.filter(f.fn).sort((a, b) => (a.done - b.done) || (a.due || "9").localeCompare(b.due || "9") || prioRank[a.priority] - prioRank[b.priority]);
    const doneCount = all.filter((t) => t.done).length;

    return `${pageHead("Tasks", `${all.length - doneCount} open, ${doneCount} done`, `<button class="btn-primary" data-act="task-add">Add task</button>`)}
    <div class="chips" style="margin-bottom:22px">
      ${Object.entries(taskFilters).map(([k, v]) => `<button class="chip" aria-pressed="${k === TK.filter}" data-act="task-filter" data-f="${k}">${v.label} <span class="muted">${all.filter(v.fn).length}</span></button>`).join("")}
    </div>
    <section class="neu card">
      ${list.length ? `<ul class="list">${list.map(Shared.taskRow).join("")}</ul>` : emptyState(TK.filter === "done" ? "Nothing finished yet." : "No tasks here. Use Add task to create one.")}
    </section>`;
  }
};

Actions["task-add"] = () => taskForm();
Actions["task-edit"] = (el) => taskForm(Store.get().tasks.find((t) => t.id === el.dataset.id));
Actions["task-filter"] = (el) => { TK.filter = el.dataset.f; App.render(); };
Actions["task-toggle"] = (el) => Store.update((s) => { const t = s.tasks.find((x) => x.id === el.dataset.id); t.done = el.checked; });
