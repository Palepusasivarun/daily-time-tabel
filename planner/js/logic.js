/* Pure planning rules: no DOM here, so it is easy to test or move to a backend. */
const Logic = {
  eventsOn(date) {
    return Store.get().events.filter((e) => e.date <= date && date <= (e.end || e.date));
  },

  isOff(date) {
    if (CONFIG.weekOff.includes(D.dow(date))) return true;
    return Logic.eventsOn(date).some((e) => CONFIG.eventTypes[e.type]?.countsAsOff);
  },

  reminderLeadDays() {
    const v = Number(Store.get().settings?.leadDays);
    return Number.isFinite(v) && v >= 0 ? v : CONFIG.reminder.leadDays;
  },

  reminderMinStreak() {
    const v = Number(Store.get().settings?.minStreak);
    return Number.isFinite(v) && v >= 1 ? v : CONFIG.reminder.minStreak;
  },

  attendanceLimit() {
    const v = Number(Store.get().settings?.attThreshold);
    return Number.isFinite(v) && v >= 1 && v <= 100 ? v : CONFIG.attendance.threshold;
  },

  /** Runs of consecutive days off that touch the next `lookaheadDays`. */
  offStreaks(from = D.today(), lookahead = CONFIG.reminder.lookaheadDays) {
    const minStreak = Logic.reminderMinStreak();
    const out = [];
    let run = null;
    for (let i = 0; i <= lookahead; i++) {
      const d = D.add(from, i);
      if (Logic.isOff(d)) {
        if (!run) run = { start: d, end: d, length: 0 };
        run.end = d; run.length++;
      } else if (run) { out.push(run); run = null; }
    }
    if (run) out.push(run);
    return out
      .filter((r) => r.length >= minStreak)
      .map((r) => ({
        ...r,
        daysUntil: D.diff(from, r.start),
        reasons: [...new Set(Array.from({ length: r.length }, (_, i) => Logic.eventsOn(D.add(r.start, i)).filter((e) => CONFIG.eventTypes[e.type]?.countsAsOff).map((e) => e.title)).flat())]
      }));
  },

  /** Streaks that start within the reminder window (today counts as 0). */
  reminders() {
    const today = D.today(), lead = Logic.reminderLeadDays();
    return Logic.offStreaks(today).filter((s) => s.daysUntil >= 0 && s.daysUntil <= lead);
  },

  upcomingEvents(n = 5) {
    const t = D.today();
    return Store.get().events
      .filter((e) => (e.end || e.date) >= t)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, n);
  },

  tasksOpen() { return Store.get().tasks.filter((t) => !t.done); },

  classesOn(date) {
    const dow = D.dow(date);
    return Store.get().timetable.filter((c) => c.day === dow).sort((a, b) => a.start.localeCompare(b.start));
  },

  progress(p) {
    const m = p.milestones || [];
    return m.length ? Math.round((m.filter((x) => x.done).length / m.length) * 100) : (p.status === "completed" ? 100 : 0);
  },

  /* ---------- attendance predictor ---------- */
  att(sid) { return Store.get().attendance?.[sid] || { attended: 0, total: 0 }; },

  /** percentage for a record, or null if nothing is recorded yet */
  pct(attended, total) { return total > 0 ? (attended / total) * 100 : null; },

  /** most classes you can still miss and stay at or above the limit */
  safeMisses(attended, total, limit = Logic.attendanceLimit()) {
    const r = limit / 100;
    return Math.max(0, Math.floor(attended / r - total + 1e-9));
  },

  /** classes to attend in a row to climb back to the limit (0 if already there) */
  needToAttend(attended, total, limit = Logic.attendanceLimit()) {
    const r = limit / 100;
    if (total === 0 || attended / total >= r) return 0;
    return Math.ceil((r * total - attended) / (1 - r) - 1e-9);
  },

  /** periods per subject on the given weekdays (0 to 6) */
  periodsOn(days) {
    const out = {};
    Store.get().timetable.forEach((c) => {
      if (c.sid && days.includes(c.day)) out[c.sid] = (out[c.sid] || 0) + (c.periods || 1);
    });
    return out;
  },

  /** what happens to every subject if the given extra classes are missed */
  predict(missBySid) {
    return Store.get().subjects.map((s) => {
      const { attended, total } = Logic.att(s.id);
      const miss = missBySid[s.id] || 0;
      const now = Logic.pct(attended, total);
      // nothing recorded yet, so there is nothing meaningful to project
      const after = total > 0 ? Logic.pct(attended, total + miss) : null;
      return { s, attended, total, miss, now, after, safe: Logic.safeMisses(attended, total), need: Logic.needToAttend(attended, total),
        safeAfter: Logic.safeMisses(attended, total + miss), needAfter: Logic.needToAttend(attended, total + miss) };
    });
  },

  status(p) {
    if (p == null) return "none";
    const t = Logic.attendanceLimit();
    return p < t ? "low" : p < t + CONFIG.attendance.warnBuffer ? "close" : "safe";
  },

  streakText(s) {
    const range = s.length === 1 ? D.short(s.start) : `${D.short(s.start)} to ${D.short(s.end)}`;
    const kind = s.length >= 5 ? "Holiday break" : s.length >= 3 ? "Long weekend" : s.reasons.length ? "2-day break" : "2-day weekend";
    return { range, why: s.reasons.length ? s.reasons.join(", ") : "Weekend", kind };
  }
};
