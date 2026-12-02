const CIRC = 2 * Math.PI * 46;

const allTracks = () => [...CONFIG.sounds, ...Store.get().customTracks.map((t) => ({ ...t, type: "url" }))];

function paintTimer() {
  const { remaining, total, running, preset } = Timer.state;
  const t = $("#dial-time"); if (!t) return;
  t.textContent = T.clock(remaining);
  $("#dial-label").textContent = running ? preset.label : preset.label + (remaining === total ? "" : " (paused)");
  $("#dial-prog").style.strokeDashoffset = CIRC * (1 - remaining / total);
  $("#dial-toggle").textContent = running ? "Pause" : remaining === total ? "Start" : "Resume";
  $("#dial-sessions").textContent = `${Timer.sessionsToday()} focus sessions today`;
}

VIEWS.focus = {
  title: "Focus",
  render() {
    const { preset, minutes } = Timer.state;
    const tracks = allTracks();
    const playing = Sound.playingCount;
    const { minMinutes, maxMinutes, quickMinutes } = CONFIG.timer;

    return `${pageHead("Focus", "Set any length you like and play your study sounds together")}
    <div class="focus-wrap">
      <section class="neu dial-card">
        <div class="chips" role="tablist" aria-label="Timer mode">
          ${Timer.presets.map((p) => `<button class="chip" role="tab" aria-pressed="${p.id === preset.id}" data-act="timer-preset" data-id="${p.id}">${p.label}</button>`).join("")}
        </div>
        <div class="dial">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="46"/>
            <circle class="prog" id="dial-prog" cx="50" cy="50" r="46" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>
          <div class="dial-read"><div class="time" id="dial-time" role="timer" aria-live="off"></div><div class="lbl" id="dial-label"></div></div>
        </div>
        <div class="ctrls">
          <button class="neu-btn btn" data-act="timer-reset">Reset</button>
          <button class="btn-primary" id="dial-toggle" data-act="timer-toggle"></button>
        </div>

        <form class="len" data-submit="timer-len">
          <label for="dur">${esc(preset.label)} length</label>
          <div class="len-row">
            <input class="input num" id="dur" name="m" type="number" inputmode="numeric" min="${minMinutes}" max="${maxMinutes}" value="${minutes}" required>
            <span class="muted">minutes</span>
            <button class="neu-btn btn-sm" type="submit">Set</button>
          </div>
          <div class="chips quick" role="group" aria-label="Quick lengths">
            ${quickMinutes.map((m) => `<button type="button" class="chip" aria-pressed="${m === minutes}" data-act="timer-quick" data-m="${m}">${m} min</button>`).join("")}
          </div>
        </form>
        <p class="muted small" id="dial-sessions"></p>
      </section>

      <section class="neu card">
        <h2>Study sounds ${playing ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' : ""}</h2>
        <div class="row" style="gap:10px;margin-bottom:16px">
          <button class="btn-primary btn-sm" style="padding:8px 16px" data-act="sound-all">Play all</button>
          <button class="neu-btn btn-sm" data-act="sound-none" ${playing ? "" : "disabled"}>Stop all</button>
          <span class="muted small" style="margin-left:auto">${playing ? `${playing} playing` : "Layer as many as you like"}</span>
        </div>
        <div class="list" id="tracks">
          ${tracks.map((t) => {
            const on = Sound.isPlaying(t.id);
            return `<div class="track neu-sm ${on ? "on" : ""}">
              <button class="ico-btn" data-act="track" data-id="${esc(t.id)}" aria-pressed="${on}" aria-label="${on ? "Stop" : "Play"} ${esc(t.label)}">${ICON(on ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5l11 7-11 7z", 18)}</button>
              <div class="grow"><strong>${esc(t.label)}</strong><br><small class="muted">${esc(t.note || "Your track")}</small></div>
              <input class="lvl" type="range" min="0" max="1" step="0.01" value="${Sound.level(t.id)}" aria-label="${esc(t.label)} volume" oninput="Sound.setLevel(this.dataset.id,+this.value)" data-id="${esc(t.id)}">
              ${t.type === "url" ? `<button class="x" data-act="track-edit" data-id="${esc(t.id)}" aria-label="Edit ${esc(t.label)}">${ICON("M4 20h4L19 9l-4-4L4 16z", 15)}</button><button class="x" data-act="track-del" data-id="${esc(t.id)}" aria-label="Remove ${esc(t.label)}">${ICON("M6 6l12 12M18 6L6 18", 16)}</button>` : ""}
            </div>`;
          }).join("")}
        </div>
        <div class="field" style="margin-top:22px"><label for="vol">Master volume</label>
          <input id="vol" type="range" min="0" max="1" step="0.01" value="${Sound.volume}" oninput="Sound.setVolume(+this.value)"></div>
        <button class="neu-btn btn" style="width:100%" data-act="track-add">Add your own link</button>
      </section>
    </div>`;
  },
  mount() {
    paintTimer();
    const a = Timer.subscribe(paintTimer);
    const b = Sound.subscribe(() => { if (App.current === "focus") App.render(); });
    return () => { a(); b(); };
  }
};

Actions["timer-preset"] = (el) => { Timer.setPreset(el.dataset.id); App.render(); };
Actions["timer-reset"] = () => Timer.reset();
Actions["timer-len"] = (form) => {
  const m = Timer.setMinutes(new FormData(form).get("m"));
  toast(`Set to ${m} ${m === 1 ? "minute" : "minutes"}`); App.render();
};
Actions["timer-quick"] = (el) => { Timer.setMinutes(Number(el.dataset.m)); App.render(); };

Actions["sound-all"] = () => Sound.playAll(allTracks());
Actions["sound-none"] = () => Sound.stopAll();
Actions["track"] = (el) => { const t = allTracks().find((x) => x.id === el.dataset.id); if (t) Sound.toggle(t); };
Actions["track-del"] = (el) => {
  Sound.stop(el.dataset.id);
  Store.update((s) => { s.customTracks = s.customTracks.filter((t) => t.id !== el.dataset.id); });
};
function trackForm(t = {}) {
  openForm({
    title: t.id ? "Edit track" : "Add a track",
    submit: t.id ? "Save changes" : "Add track",
    fields: [
      { name: "label", label: "Name", value: t.label, required: true, placeholder: "Lo-fi stream" },
      { name: "url", label: "Audio link (mp3, ogg or stream)", type: "url", value: t.url, required: true, placeholder: "https://" }
    ],
    danger: t.id ? {
      label: "Remove",
      onClick: () => { Sound.stop(t.id); Store.update((s) => { s.customTracks = s.customTracks.filter((x) => x.id !== t.id); }); }
    } : null,
    onSubmit: (v) => Store.update((s) => {
      if (t.id) { Sound.stop(t.id); Object.assign(s.customTracks.find((x) => x.id === t.id), { label: v.label, url: v.url }); }
      else s.customTracks.push({ id: uid(), label: v.label, url: v.url, note: "Your track" });
    })
  });
}

Actions["track-add"] = () => trackForm();
Actions["track-edit"] = (el) => trackForm(Store.get().customTracks.find((t) => t.id === el.dataset.id));
