// Sprout Hollow's sounds: every effect is synthesised with WebAudio, so the
// game ships no sound files and plays offline. A tiny plucked-note melody
// opens each day; short blips answer every action at once.

const NOTES = { C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392.0, A: 440.0, B: 493.88, C2: 523.25, E2: 659.25, G2: 783.99 };

export function createSound() {
  let ctx = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem('sprout-hollow.muted') === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** A short plucked note: a triangle wave with a quick decay. */
  function pluck(freq, when, dur, vol, type = 'triangle') {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  /** Filtered noise, for water and rustles. */
  function noise(when, dur, vol, freq) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(when);
  }

  function now() {
    const ac = ensure();
    return ac ? ac.currentTime : 0;
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem('sprout-hollow.muted', muted ? '1' : '0');
      } catch {
        // Storage can be off: the setting then lasts this visit only.
      }
      return muted;
    },
    unlock() {
      ensure();
    },
    plant() {
      const t = now();
      pluck(NOTES.E, t, 0.12, 0.18);
      pluck(NOTES.G, t + 0.07, 0.16, 0.15);
    },
    water() {
      const t = now();
      noise(t, 0.28, 0.22, 1800);
      pluck(NOTES.C2, t + 0.2, 0.1, 0.08, 'sine');
    },
    harvest() {
      const t = now();
      pluck(NOTES.G, t, 0.12, 0.2);
      pluck(NOTES.C2, t + 0.08, 0.14, 0.2);
      pluck(NOTES.E2, t + 0.16, 0.2, 0.18);
    },
    coin() {
      const t = now();
      pluck(NOTES.E2, t, 0.09, 0.14, 'sine');
      pluck(NOTES.G2, t + 0.07, 0.14, 0.12, 'sine');
    },
    error() {
      const t = now();
      pluck(160, t, 0.14, 0.14, 'square');
    },
    shovel() {
      const t = now();
      noise(t, 0.16, 0.2, 700);
      pluck(NOTES.D, t + 0.1, 0.1, 0.1);
    },
    pest() {
      const t = now();
      pluck(NOTES.B, t, 0.08, 0.1, 'square');
      pluck(NOTES.A, t + 0.09, 0.1, 0.1, 'square');
    },
    click() {
      pluck(NOTES.C, now(), 0.06, 0.1, 'sine');
    },
    dayStart() {
      const t = now();
      const line = [NOTES.C, NOTES.E, NOTES.G, NOTES.C2, NOTES.G, NOTES.E];
      line.forEach((f, i) => pluck(f, t + i * 0.09, 0.22, 0.1, 'sine'));
    },
    seasonEnd(stars) {
      const t = now();
      const line = [NOTES.C, NOTES.E, NOTES.G, NOTES.C2];
      line.forEach((f, i) => pluck(f, t + i * 0.12, 0.3, 0.16));
      for (let i = 0; i < stars; i += 1) pluck(NOTES.G2, t + 0.55 + i * 0.15, 0.3, 0.16, 'sine');
    },
    yearEnd() {
      const t = now();
      const line = [NOTES.C, NOTES.E, NOTES.G, NOTES.C2, NOTES.E2, NOTES.G2, NOTES.C2, NOTES.G];
      line.forEach((f, i) => pluck(f, t + i * 0.13, 0.35, 0.14));
    },
  };
}
