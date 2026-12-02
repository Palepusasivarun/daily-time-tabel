/* Everything you are likely to tweak lives here. */
window.CONFIG = {
  storageKey: "daily-planner:v1",

  // Days off in a normal week (0 = Sunday ... 6 = Saturday)
  weekOff: [0, 6],
  weekStartsOn: 1, // calendar columns start on Monday

  // Break reminder: warn this many days before a run of 2+ continuous days off or long weekends
  reminder: {
    leadDays: 10,
    minStreak: 2,     // "continuous 2 days off"
    lookaheadDays: 240
  },

  // Event types shown in the calendar. Add one here and it appears everywhere.
  eventTypes: {
    academic: { label: "Academic", color: "#4f7cac" },
    exam:     { label: "Exam",     color: "#c4576a" },
    off:      { label: "Day off",  color: "#c0861f", countsAsOff: true },
    normal:   { label: "Normal",   color: "#3b9a88" }
  },

  priorities: {
    high: "High",
    med: "Medium",
    low: "Low"
  },

  // Attendance rule. VIT needs 75%. Each class period counts once (a lab block = 2).
  attendance: {
    threshold: 75,
    warnBuffer: 5   // within this many points of the limit shows as "close"
  },

  timer: {
    minMinutes: 1,
    maxMinutes: 600,
    quickMinutes: [15, 30, 45, 60, 90],
    // Defaults only. Every mode's length can be changed on the Focus page and is remembered.
    presets: [
      { id: "focus", label: "Focus", minutes: 25 },
      { id: "short", label: "Short break", minutes: 5 },
      { id: "long",  label: "Long break", minutes: 15 }
    ]
  },

  // Built-in study sounds are generated in the browser (no files needed).
  // type: "noise-brown" | "noise-rain" | "noise-white" | "pad"
  // Users can also add their own stream/file URLs from the Focus page.
  sounds: [
    { id: "brown", label: "Deep brown noise", note: "Steady, low rumble", type: "noise-brown" },
    { id: "rain",  label: "Soft rain",        note: "Light, even patter", type: "noise-rain" },
    { id: "white", label: "White noise",      note: "Masks background talk", type: "noise-white" },
    { id: "pad",   label: "Calm drone",       note: "Slow, warm tones", type: "pad" }
  ],

  // Sidebar sections. Order here = order on screen. `render` names a view in window.VIEWS.
  views: [
    { id: "today",     label: "Today",     icon: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
    { id: "timetable", label: "Timetable", icon: "M4 5h16v15H4zM4 10h16M9 5v15" },
    { id: "tasks",     label: "Tasks",     icon: "M9 11l3 3 8-8M4 5h5M4 12h3M4 19h16" },
    { id: "projects",  label: "Projects",  icon: "M3 7h6l2 2h10v10H3z" },
    { id: "calendar",  label: "Calendar",  icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
    { id: "focus",     label: "Focus",     icon: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" }
  ],

  defaultView: "today"
};
