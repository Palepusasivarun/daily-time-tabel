/* Focus timer. Lives outside the views so it keeps running while you browse. */
const Timer = (() => {
  const presets = CONFIG.timer.presets;
  const { minMinutes, maxMinutes } = CONFIG.timer;
  const clamp = (m) => Math.max(minMinutes, Math.min(maxMinutes, Math.round(Number(m) || 0) || minMinutes));
  /** length of a mode: what the user set, else the default from config */
  const minutesFor = (p) => clamp(Store.get().settings.durations?.[p.id] ?? p.minutes);

  let preset = presets[0], total = minutesFor(preset) * 60, remaining = total, endAt = 0, running = false, tick = null;
  const listeners = new Set();
  const emit = () => [...listeners].forEach((l) => l());

  const sync = () => {
    if (!running) return;
    remaining = Math.max(0, Math.round((endAt - Date.now()) / 1000));
    if (remaining === 0) complete();
    emit();
  };

  function complete() {
    running = false; clearInterval(tick);
    if (preset.id === "focus") {
      Store.update((s) => { const k = D.today(); s.sessions[k] = (s.sessions[k] || 0) + 1; }, { silent: true });
    }
    Sound.chime();
    toast(`${preset.label} finished`);
    if (window.Notification && Notification.permission === "granted") new Notification(`${preset.label} finished`, { body: "Nice work. Time to switch." });
    remaining = total;
  }

  const stop = () => { running = false; clearInterval(tick); };

  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get state() { return { preset, total, remaining, running, minutes: Math.round(total / 60), started: remaining !== total || running }; },
    presets,
    start() {
      if (running) return;
      if (remaining <= 0) remaining = total;
      endAt = Date.now() + remaining * 1000; running = true;
      clearInterval(tick); tick = setInterval(sync, 250); emit();
    },
    pause() { if (!running) return; sync(); stop(); emit(); },
    reset() { stop(); remaining = total; emit(); },
    setPreset(id) {
      preset = presets.find((x) => x.id === id) || preset;
      stop(); total = minutesFor(preset) * 60; remaining = total; emit();
    },
    /** change the length of the current mode (any whole number of minutes) and remember it */
    setMinutes(m) {
      const mins = clamp(m);
      Store.update((s) => { s.settings.durations ||= {}; s.settings.durations[preset.id] = mins; }, { silent: true });
      stop(); total = mins * 60; remaining = total; emit();
      return mins;
    },
    sessionsToday() { return Store.get().sessions[D.today()] || 0; }
  };
})();
