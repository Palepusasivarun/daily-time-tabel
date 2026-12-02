const PJ = { tab: "ongoing" };

function projectForm(p = {}) {
  openForm({
    title: p.id ? "Edit project" : "New project",
    submit: p.id ? "Save changes" : "Create project",
    fields: [
      { name: "title", label: "Project name", value: p.title, required: true },
      { name: "desc", label: "Short description", value: p.desc },
      { name: "due", label: "Deadline", type: "date", value: p.due ?? "" }
    ],
    danger: p.id ? { label: "Delete project", onClick: () => Store.update((s) => { s.projects = s.projects.filter((x) => x.id !== p.id); }) } : null,
    onSubmit(v) {
      Store.update((s) => {
        if (p.id) Object.assign(s.projects.find((x) => x.id === p.id), v);
        else s.projects.unshift({ id: uid(), status: "ongoing", milestones: [], ...v });
      });
    }
  });
}

const projectCard = (p) => {
  const pct = Logic.progress(p), done = p.status === "completed";
  return `<article class="neu proj">
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      <div><h3>${esc(p.title)}</h3><p class="small muted">${esc(p.desc || "")}</p></div>
      <button class="neu-btn btn-sm" data-act="proj-edit" data-id="${p.id}">Edit</button>
    </div>
    <div><div class="meta"><span>${pct}% complete</span><span>${done ? "Finished " + D.short(p.completedOn || D.today()) : p.due ? "Due " + D.short(p.due) : "No deadline"}</span></div>
      <div class="bar ${done ? "ok" : ""}" style="margin-top:8px"><i style="width:${pct}%"></i></div></div>
    <div class="ms">
      ${(p.milestones || []).map((m, i) => `<div class="row"><label class="grow"><input class="check" type="checkbox" data-change="ms-toggle" data-id="${p.id}" data-i="${i}" ${m.done ? "checked" : ""}><span class="${m.done ? "muted" : ""}" ${m.done ? 'style="text-decoration:line-through"' : ""}>${esc(m.t)}</span></label>
        <button class="x" data-act="ms-edit" data-id="${p.id}" data-i="${i}" aria-label="Edit milestone">${ICON("M4 20h4L19 9l-4-4L4 16z", 14)}</button></div>`).join("")}
    </div>
    ${done ? "" : `<form class="inline-add" data-submit="ms-add" data-id="${p.id}">
      <input class="input" name="t" placeholder="Add a milestone" aria-label="New milestone" required>
      <button class="neu-btn btn-sm" type="submit">Add</button></form>`}
    <button class="${done ? "neu-btn btn" : "btn-primary"}" data-act="proj-status" data-id="${p.id}">${done ? "Reopen project" : "Mark as completed"}</button>
  </article>`;
};

VIEWS.projects = {
  title: "Projects",
  render() {
    const ps = Store.get().projects;
    const list = ps.filter((p) => p.status === PJ.tab);
    return `${pageHead("Projects", `${ps.filter((p) => p.status === "ongoing").length} ongoing, ${ps.filter((p) => p.status === "completed").length} completed`, `<button class="btn-primary" data-act="proj-add">New project</button>`)}
    <div class="chips" style="margin-bottom:22px">
      ${["ongoing", "completed"].map((k) => `<button class="chip" aria-pressed="${k === PJ.tab}" data-act="proj-tab" data-tab="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}
    </div>
    ${list.length ? `<div class="grid cols-3">${list.map(projectCard).join("")}</div>` : emptyState(PJ.tab === "ongoing" ? "No ongoing projects. Start one with New project." : "Finished projects will show up here.")}`;
  }
};

Actions["proj-add"] = () => projectForm();
Actions["proj-edit"] = (el) => projectForm(Store.get().projects.find((p) => p.id === el.dataset.id));
Actions["proj-tab"] = (el) => { PJ.tab = el.dataset.tab; App.render(); };
Actions["proj-status"] = (el) => {
  Store.update((s) => {
    const p = s.projects.find((x) => x.id === el.dataset.id);
    p.status = p.status === "completed" ? "ongoing" : "completed";
    p.completedOn = p.status === "completed" ? D.today() : "";
  });
  toast("Project updated");
};
Actions["ms-toggle"] = (el) => Store.update((s) => { s.projects.find((x) => x.id === el.dataset.id).milestones[el.dataset.i].done = el.checked; });
Actions["ms-edit"] = (el) => {
  const proj = Store.get().projects.find((x) => x.id === el.dataset.id);
  const idx = Number(el.dataset.i), ms = proj?.milestones?.[idx];
  if (!ms) return;
  openForm({
    title: "Edit milestone", submit: "Save changes",
    fields: [{ name: "t", label: "Milestone", value: ms.t, required: true }],
    danger: { label: "Delete", onClick: () => Store.update((s) => { s.projects.find((x) => x.id === el.dataset.id).milestones.splice(idx, 1); }) },
    onSubmit: (v) => Store.update((s) => { s.projects.find((x) => x.id === el.dataset.id).milestones[idx].t = v.t.trim(); })
  });
};
Actions["ms-add"] = (form) => {
  const t = new FormData(form).get("t").trim(); if (!t) return;
  Store.update((s) => s.projects.find((x) => x.id === form.dataset.id).milestones.push({ t, done: false }));
};
