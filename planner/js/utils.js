const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);

/* Dates are plain "YYYY-MM-DD" strings in local time. */
const D = {
  iso: (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
  parse: (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); },
  today: () => D.iso(new Date()),
  add: (s, n) => { const d = D.parse(s); d.setDate(d.getDate() + n); return D.iso(d); },
  diff: (a, b) => Math.round((D.parse(b) - D.parse(a)) / 864e5),
  dow: (s) => D.parse(s).getDay(),
  short: (s) => D.parse(s).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
  long: (s) => D.parse(s).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  month: (y, m) => new Date(y, m, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }),
  relative(s) {
    const n = D.diff(D.today(), s);
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n === -1) return "Yesterday";
    return n > 0 ? `In ${n} days` : `${-n} days ago`;
  }
};

const T = {
  nowMin: () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); },
  toMin: (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; },
  fmt: (hhmm) => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(); d.setHours(h, m); return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); },
  clock: (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`
};

const ICON = (path, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
