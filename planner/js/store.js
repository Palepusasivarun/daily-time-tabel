/* Single source of truth. Saves to localStorage; swap load/save for an API later. */
const Store = (() => {
  const listeners = new Set();

  const FAKE_TASKS = new Set(["Finish lab record", "Revise chapter 4 notes", "Submit assignment", "Pay hostel fee"]);
  const FAKE_PROJECTS = new Set(["Mini project", "Portfolio site", "Physics seminar"]);
  const FAKE_EVENTS = new Set(["Lab record due", "Semester exams", "Christmas", "New year", "Sankranti holidays"]);

  const seedEvents = () => (SEED.events || []).map((e) => ({ id: uid(), ...e }));

  const sample = () => ({
    version: 3,
    profile: { name: "Varun", role: "Tap to edit profile", photo: "" },
    theme: "light",
    settings: { notify: false, lastNotified: "", durations: {} },
    tasks: [],
    projects: [],
    // Real courses and weekly classes from the VTOP export (js/seed.js)
    subjects: SEED.subjects.map((s) => ({ ...s })),
    timetable: SEED.timetable.map((c) => ({ id: uid(), ...c })),
    // attendance[subjectId] = { attended, total }. Enter these from VTOP's attendance page.
    attendance: Object.fromEntries(SEED.subjects.map((s) => [s.id, { attended: 0, total: 0 }])),
    events: seedEvents(),
    sessions: {},
    customTracks: []
  });

  /** Bring data saved by an older version up to date without losing the user's own items. */
  const migrate = (s) => {
    let dirty = false;
    if (!s.subjects) {
      const fresh = sample();
      s.subjects = fresh.subjects; s.timetable = fresh.timetable; s.attendance = fresh.attendance;
      dirty = true;
    }
    s.attendance ||= {};
    s.subjects.forEach((x) => { s.attendance[x.id] ||= { attended: 0, total: 0 }; });
    s.settings ||= {}; s.settings.durations ||= {};
    s.tasks ||= []; s.projects ||= []; s.events ||= []; s.sessions ||= {}; s.customTracks ||= [];

    if ((s.version || 1) < 2) {
      s.tasks = s.tasks.filter((t) => !FAKE_TASKS.has(t.title));
      s.projects = s.projects.filter((p) => !FAKE_PROJECTS.has(p.title));
      s.events = s.events.filter((e) => !FAKE_EVENTS.has(e.title));
      const existing = new Set(s.events.map((e) => `${e.date}|${e.title}`));
      seedEvents().forEach((e) => {
        if (!existing.has(`${e.date}|${e.title}`)) s.events.push(e);
      });
      s.version = 2;
      dirty = true;
    }
    if ((s.version || 1) < 3) {
      s.profile ||= { name: "Varun", role: "Tap to edit profile", photo: "" };
      if (!s.profile.name || s.profile.name === "Guest") s.profile.name = "Varun";
      s.version = 3;
      dirty = true;
    }
    return { state: s, dirty };
  };

  let state;
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    const res = migrate(raw ? JSON.parse(raw) : sample());
    state = res.state;
    if (res.dirty || !raw) localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
  } catch {
    state = sample();
  }

  const save = () => { try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(state)); } catch {} };

  return {
    get: () => state,
    /** mutate via a function, then save and notify */
    update(fn, { silent = false } = {}) {
      fn(state); save();
      if (!silent) [...listeners].forEach((l) => l(state));
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reset(empty = false) {
      state = sample();
      if (empty) Object.assign(state, { tasks: [], projects: [], events: [], sessions: {}, customTracks: [] });
      save(); [...listeners].forEach((l) => l(state));
    }
  };
})();
