/* Small shared UI helpers: toast, form dialog, action registry. */
const dlg = $("#dlg");
let toastTimer;
function toast(msg) {
  const el = $("#toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/**
 * openForm({ title, fields:[{name,label,type,value,options,required}], submit, onSubmit, extra })
 * types: text, date, time, number, select, textarea
 */
function openForm({ title, fields, submit = "Save", onSubmit, danger }) {
  const html = fields.map((f) => {
    const id = "f-" + f.name, v = esc(f.value ?? "");
    let control;
    if (f.type === "select") control = `<select class="select" id="${id}" name="${f.name}">${Object.entries(f.options).map(([k, l]) => `<option value="${esc(k)}" ${k === f.value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    else if (f.type === "textarea") control = `<textarea class="input" id="${id}" name="${f.name}" rows="3">${v}</textarea>`;
    else control = `<input class="input" id="${id}" name="${f.name}" type="${f.type || "text"}" value="${v}" ${f.required ? "required" : ""} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""} ${f.min != null ? `min="${f.min}"` : ""} ${f.max != null ? `max="${f.max}"` : ""}>`;
    return `<div class="field"><label for="${id}">${esc(f.label)}</label>${control}</div>`;
  }).join("");
  dlg.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${html}
    <div class="dlg-actions">
      ${danger ? `<button type="button" class="neu-btn btn" data-danger style="margin-right:auto;color:var(--danger)">${esc(danger.label)}</button>` : ""}
      <button type="button" class="neu-btn btn" data-cancel>Cancel</button>
      <button class="btn-primary" type="submit">${esc(submit)}</button>
    </div></form>`;
  const form = $("form", dlg);
  form.onsubmit = (e) => { e.preventDefault(); onSubmit(Object.fromEntries(new FormData(form))); dlg.close(); };
  $("[data-cancel]", dlg).onclick = () => dlg.close();
  const dz = $("[data-danger]", dlg); if (dz) dz.onclick = () => { danger.onClick(); dlg.close(); };
  dlg.showModal();
  $("input,select,textarea", dlg)?.focus();
}

/* Action registry: any element with data-act="name" calls Actions.name(el, event). */
const Actions = {};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && Actions[el.dataset.act]) Actions[el.dataset.act](el, e);
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-change]");
  if (el && Actions[el.dataset.change]) Actions[el.dataset.change](el, e);
});
document.addEventListener("submit", (e) => {
  const el = e.target.closest("[data-submit]");
  if (el && Actions[el.dataset.submit]) { e.preventDefault(); Actions[el.dataset.submit](el, e); }
});

/* View registry: each view file sets VIEWS.name = { title, render(), mount?(root) } */
const VIEWS = {};

const pageHead = (title, sub = "", actions = "") =>
  `<header class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div><div class="row">${actions}</div></header>`;

const emptyState = (msg) => `<div class="empty">${msg}</div>`;
