/* Study sounds, mixed like layers: any number can play at once, each with its own volume.
   Built-in sounds are generated with Web Audio (no files). Custom tracks are audio URLs. */
const Sound = (() => {
  let ctx, master, volume = 0.7;
  const active = new Map();   // id -> { stop(), apply() }
  const levels = {};          // id -> 0..1, remembered while the page is open
  const listeners = new Set();
  const emit = () => [...listeners].forEach((l) => l());
  const level = (id) => levels[id] ?? 0.6;

  const ensure = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = volume;
      // gentle limiter so several layers together never clip
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
  };

  const noiseBuffer = (kind) => {
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * 0.5;
    }
    return buf;
  };

  function noiseSource(kind, filters, level = 0.8) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(kind); src.loop = true;
    let node = src;
    filters.forEach(([type, f]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; node.connect(b); node = b; });
    const g = ctx.createGain(); g.gain.value = level; node.connect(g); src.start();
    return { out: g, stop() { src.stop(); } };
  }

  const makers = {
    "noise-brown": () => noiseSource("brown", []),
    "noise-white": () => noiseSource("white", [["lowpass", 9000]]),
    "noise-rain": () => noiseSource("white", [["highpass", 900], ["lowpass", 7000]], 0.55),
    pad: () => {
      const g = ctx.createGain(); g.gain.value = 0.18;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      lfo.frequency.value = 0.08; lfoG.gain.value = 350; lfo.connect(lfoG); lfoG.connect(lp.frequency);
      const oscs = [110, 164.81, 220, 277.18].flatMap((f) => [-4, 4].map((c) => {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f; o.detune.value = c; o.connect(g); o.start(); return o;
      }));
      g.connect(lp); lfo.start();
      return { out: lp, stop() { oscs.forEach((o) => o.stop()); lfo.stop(); } };
    }
  };

  function start(track) {
    if (active.has(track.id)) return;
    ensure();
    if (track.type === "url") {
      const el = new Audio(track.url); el.loop = true;
      const apply = () => { el.volume = Math.min(1, level(track.id) * volume * 1.4); };
      apply();
      el.play().catch(() => { active.delete(track.id); emit(); toast("Could not play that link. Check it is a direct audio URL."); });
      active.set(track.id, { stop() { el.pause(); el.removeAttribute("src"); el.load(); }, apply });
    } else {
      const node = makers[track.type]();
      const g = ctx.createGain(); g.gain.value = level(track.id);
      node.out.connect(g); g.connect(master);
      active.set(track.id, {
        stop() { try { node.stop(); } catch {} g.disconnect(); },
        apply() { g.gain.value = level(track.id); }
      });
    }
  }

  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get volume() { return volume; },
    get playingCount() { return active.size; },
    isPlaying: (id) => active.has(id),
    level,

    play(track) { start(track); emit(); },
    stop(id) { active.get(id)?.stop(); active.delete(id); emit(); },
    toggle(track) { active.has(track.id) ? Sound.stop(track.id) : Sound.play(track); },
    playAll(tracks) { tracks.forEach(start); emit(); },
    stopAll() { active.forEach((a) => a.stop()); active.clear(); emit(); },

    setVolume(v) { volume = v; if (master) master.gain.value = v; active.forEach((a) => a.apply()); },
    setLevel(id, v) { levels[id] = v; active.get(id)?.apply(); },

    chime() {
      try {
        ensure();
        [660, 880, 1100].forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = "sine";
          g.gain.setValueAtTime(0, ctx.currentTime + i * 0.18);
          g.gain.linearRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.7);
          o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.75);
        });
      } catch {}
    }
  };
})();
