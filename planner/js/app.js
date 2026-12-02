const App = {
  current: null,
  unmount: null,

  go(id) {
    if (!VIEWS[id]) id = CONFIG.defaultView;
    if (location.hash.slice(1) !== id) { location.hash = id; return; }
    App.current = id; App.render(true);
    $("#view").focus({ preventScroll: true });
  },

  render(scrollTop = false) {
    const root = $("#view");
    const y = window.scrollY;
    App.unmount?.(); App.unmount = null;
    root.innerHTML = VIEWS[App.current].render();
    const m = VIEWS[App.current].mount?.(root);
    if (typeof m === "function") App.unmount = m;
    window.scrollTo(0, scrollTop ? 0 : y);
    App.chrome();
    document.title = `${VIEWS[App.current].title} · Daily Planner`;
  },

  /** profile, nav, theme: everything outside the main view */
  chrome() {
    const s = Store.get();
    document.documentElement.dataset.theme = s.theme;
    $("#p-name").textContent = s.profile.name || "Your name";
    $("#p-role").textContent = s.profile.role || "Add a role";
    const initials = (s.profile.name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    $("#avatar").innerHTML = s.profile.photo ? `<img src="${esc(s.profile.photo)}" alt="">` : esc(initials);

    const pip = Logic.reminders().length;
    $("#nav").innerHTML = CONFIG.views.map((v) =>
      `<button data-act="go" data-view="${v.id}" ${v.id === App.current ? 'aria-current="page"' : ""}>${ICON(v.icon)}<span>${v.label}</span>${v.id === "calendar" && pip ? `<span class="pip" title="Break coming up">${pip}</span>` : ""}</button>`
    ).join("");
  },

  paintMini() {
    const st = Timer.state, el = $("#mini-timer");
    const show = st.running || st.started;
    el.hidden = !show || App.current === "focus";
    el.classList.toggle("paused", !st.running);
    $("#mini-time").textContent = T.clock(st.remaining);
    document.title = st.running ? `${T.clock(st.remaining)} · ${st.preset.label}` : `${VIEWS[App.current]?.title ?? ""} · Daily Planner`;
  },

  /** Browser notification, once per day, when a 2+ day break or long weekend is inside the reminder window */
  notify() {
    const s = Store.get();
    if (!s.settings.notify || !window.Notification || Notification.permission !== "granted") return;
    const list = Logic.reminders().slice().sort((a, b) =>
      ((b.reasons.length > 0 || b.length >= 3) - (a.reasons.length > 0 || a.length >= 3)) || (b.length - a.length) || (a.daysUntil - b.daysUntil));
    const r = list[0];
    if (!r || s.settings.lastNotified === D.today()) return;
    const x = Logic.streakText(r);
    new Notification(r.daysUntil === 0 ? `${x.kind} starts today` : `${x.kind}: ${r.length} days off in ${r.daysUntil} days`, { body: `${x.range} (${x.why})` });
    Store.update((st) => { st.settings.lastNotified = D.today(); }, { silent: true });
  },

  init() {
    Store.subscribe(() => App.render());
    Timer.subscribe(App.paintMini);
    window.addEventListener("hashchange", () => App.go(location.hash.slice(1)));
    App.go(location.hash.slice(1) || CONFIG.defaultView);
    App.paintMini(); App.notify();
    // refresh time-based UI (greeting, "in progress" classes) each minute
    setInterval(() => { if (!dlg.open && !Timer.state.running) App.render(); else App.chrome(); }, 60000);
  }
};

Actions.go = (el) => App.go(el.dataset.view);
Actions["toggle-theme"] = () => Store.update((s) => { s.theme = s.theme === "dark" ? "light" : "dark"; });

function resizeAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const size = 256;
        const c = document.createElement("canvas");
        c.width = size; c.height = size;
        const ctx = c.getContext("2d");
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

Actions["edit-profile"] = () => {
  const p = Store.get().profile;
  let draftPhoto = p.photo || "";
  const initials = (name) => (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  dlg.innerHTML = `<form method="dialog"><h2>Your profile</h2>
    <div class="field"><label>Profile photo</label>
      <div class="row" style="gap:14px;align-items:center">
        <span class="avatar" id="p-prev" style="width:60px;height:60px;font-size:20px">${draftPhoto ? `<img src="${esc(draftPhoto)}" alt="">` : esc(initials(p.name))}</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <input type="file" id="p-file" accept="image/*" hidden>
          <button type="button" class="neu-btn btn-sm" id="p-upload">Upload from device</button>
          <button type="button" class="neu-btn btn-sm" id="p-remove" ${draftPhoto ? "" : "hidden"}>Remove</button>
        </div>
      </div>
    </div>
    <div class="field"><label for="f-name">Name</label>
      <input class="input" id="f-name" name="name" type="text" value="${esc(p.name)}" required></div>
    <div class="field"><label for="f-role">Role or course</label>
      <input class="input" id="f-role" name="role" type="text" value="${esc(p.role)}" placeholder="e.g. B.Tech, 3rd year"></div>
    <div class="field"><label for="f-photo">Or photo link (optional)</label>
      <input class="input" id="f-photo" name="photoUrl" type="url" value="${draftPhoto.startsWith("data:") ? "" : esc(draftPhoto)}" placeholder="https://"></div>
    <div class="dlg-actions">
      <button type="button" class="neu-btn btn" data-act="close-dlg">Cancel</button>
      <button class="btn-primary" type="submit">Save profile</button>
    </div></form>`;

  const prev = $("#p-prev", dlg), fileIn = $("#p-file", dlg), rmBtn = $("#p-remove", dlg), nameIn = $("#f-name", dlg), urlIn = $("#f-photo", dlg);
  const paintPrev = () => {
    prev.innerHTML = draftPhoto ? `<img src="${esc(draftPhoto)}" alt="">` : esc(initials(nameIn.value));
    rmBtn.hidden = !draftPhoto;
  };
  $("#p-upload", dlg).onclick = () => fileIn.click();
  fileIn.onchange = async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    try {
      draftPhoto = await resizeAvatar(f);
      urlIn.value = "";
      paintPrev();
    } catch {
      toast("Could not load that image");
    }
  };
  rmBtn.onclick = () => { draftPhoto = ""; urlIn.value = ""; fileIn.value = ""; paintPrev(); };
  urlIn.oninput = () => { draftPhoto = urlIn.value.trim(); paintPrev(); };
  nameIn.oninput = () => { if (!draftPhoto) paintPrev(); };
  $("form", dlg).onsubmit = (e) => {
    e.preventDefault();
    Store.update((s) => {
      s.profile.name = nameIn.value.trim();
      s.profile.role = $("#f-role", dlg).value.trim();
      s.profile.photo = draftPhoto;
    });
    dlg.close();
    toast("Profile updated");
  };
  dlg.showModal();
  nameIn.focus();
};

Actions["open-settings"] = () => {
  const s = Store.get();
  dlg.innerHTML = `<form method="dialog" data-submit="save-settings"><h2>Settings</h2>
    <div class="field"><label for="s-lead">Remind me this many days before a break</label>
      <input class="input" id="s-lead" name="leadDays" type="number" min="1" max="60" value="${Logic.reminderLeadDays()}" required></div>
    <div class="field"><label for="s-min">Minimum continuous days off to remind</label>
      <input class="input" id="s-min" name="minStreak" type="number" min="1" max="14" value="${Logic.reminderMinStreak()}" required></div>
    <div class="field"><label for="s-att">Attendance limit (%)</label>
      <input class="input" id="s-att" name="attThreshold" type="number" min="1" max="100" value="${Logic.attendanceLimit()}" required></div>
    <div class="field"><label>Browser notifications</label>
      <button type="button" class="neu-btn btn" data-act="enable-notify">${s.settings.notify ? "Notifications are on" : "Turn on break notifications"}</button></div>
    <div class="field"><label>Data</label>
      <div class="row" style="flex-wrap:wrap"><button type="button" class="neu-btn btn" data-act="clear-data">Clear all data</button>
      <button type="button" class="neu-btn btn" data-act="load-sample">Reset semester calendar</button></div></div>
    <div class="dlg-actions"><button type="button" class="neu-btn btn" data-act="close-dlg">Cancel</button><button class="btn-primary" type="submit">Save</button></div></form>`;
  dlg.showModal();
};

Actions["close-dlg"] = () => dlg.close();
Actions["save-settings"] = (form) => {
  const v = Object.fromEntries(new FormData(form));
  Store.update((s) => {
    s.settings.leadDays = Math.max(1, Math.min(60, Math.round(Number(v.leadDays) || 10)));
    s.settings.minStreak = Math.max(1, Math.min(14, Math.round(Number(v.minStreak) || 2)));
    s.settings.attThreshold = Math.max(1, Math.min(100, Math.round(Number(v.attThreshold) || 75)));
  });
  dlg.close();
  toast("Settings saved");
};

Actions["enable-notify"] = async () => {
  if (!window.Notification) return toast("This browser does not support notifications");
  const p = await Notification.requestPermission();
  Store.update((s) => { s.settings.notify = p === "granted"; }, { silent: true });
  toast(p === "granted" ? "Notifications on" : "Permission was blocked in your browser");
  if (p === "granted") App.notify();
  dlg.close();
};
Actions["clear-data"] = () => { if (confirm("Remove all tasks, projects, classes and dates?")) { Store.reset(true); dlg.close(); toast("All data cleared"); } };
Actions["load-sample"] = () => { if (confirm("Reset calendar to the VIT Winter 2026-27 dates and clear tasks/projects?")) { Store.reset(false); dlg.close(); toast("Semester calendar loaded"); } };

dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
App.init();
