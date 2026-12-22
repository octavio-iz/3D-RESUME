// Sound, made entirely in code (Web Audio, no audio files to download):
// - a lo-fi hip hop loop: dusty kick/snare/hats with swing, jazzy electric-piano
//   chords through a low-pass filter, a soft bass line, vinyl crackle and wow;
// - ambient sound: sea/wind wash and the odd bird.
// The beat gets a little louder while the camera is at the kiosco, and the
// speakers on the kiosco wall read `musicLevel()` to pump with it.
// Browsers only allow audio after a click/tap/key, so it starts on the first
// interaction and the Sound button toggles it.
import { scrollState } from "./scroll";
import { STOPS } from "./content";

const KIOSCO_STOP = 1;
const BPM = 78;
const BEAT = 60 / BPM;
const STEP = BEAT / 4; // 16th notes
// Pre-schedule slightly over half a second into the native Web Audio thread so
// main-thread spikes (3D shader compiles, avatar/image decodes) never slow down
// or stutter the music.
const LOOKAHEAD = 0.55;
const TICK_MS = 50;

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let ambBus: GainNode;
let tone: BiquadFilterNode;
let lpf: BiquadFilterNode;
let analyser: AnalyserNode;
let noise: AudioBuffer;
let timer = 0;
let clockWorker: Worker | null = null;
let nextTime = 0;
let step = 0;
let on = false;
let lastMusicGain = -1;
let nextBird = 0;
const listeners = new Set<(on: boolean) => void>();
const levelBuf = new Float32Array(256);
let cachedLevel = 0;
let cachedLevelAt = -1;

export const isSoundOn = () => on;
export function onSoundChange(fn: (on: boolean) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

// ── instruments ────────────────────────────────────────────────────
function noiseBuffer(c: AudioContext) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function kick(t: number, v = 1) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  o.connect(g).connect(musicBus);
  o.start(t);
  o.stop(t + 0.4);
}

function noiseHit(t: number, dur: number, type: BiquadFilterType, freq: number, q: number, v: number) {
  const c = ctx!;
  const s = c.createBufferSource();
  s.buffer = noise;
  s.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(musicBus);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

const snare = (t: number) => {
  noiseHit(t, 0.22, "bandpass", 1800, 0.8, 0.45);
  // a little body
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(190, t);
  g.gain.setValueAtTime(0.2, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g).connect(musicBus);
  o.start(t);
  o.stop(t + 0.12);
};
const hat = (t: number, v: number) => noiseHit(t, 0.05, "highpass", 7000, 0.7, v);

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Soft electric piano: two slightly detuned sines + a quiet octave triangle.
function keys(t: number, notes: number[], dur: number) {
  const c = ctx!;
  notes.forEach((n, i) => {
    const g = c.createGain();
    const strum = i * 0.018;
    g.gain.setValueAtTime(0.0001, t + strum);
    g.gain.exponentialRampToValueAtTime(0.07, t + strum + 0.02);
    g.gain.exponentialRampToValueAtTime(0.03, t + strum + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(tone);
    [-6, 6].forEach((det) => {
      const o = c.createOscillator();
      o.frequency.value = mtof(n);
      o.detune.value = det;
      o.connect(g);
      o.start(t + strum);
      o.stop(t + dur + 0.05);
    });
    const o2 = c.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = mtof(n + 12);
    const g2 = c.createGain();
    g2.gain.value = 0.18;
    o2.connect(g2).connect(g);
    o2.start(t + strum);
    o2.stop(t + dur + 0.05);
  });
}

function bass(t: number, n: number, dur: number) {
  const c = ctx!;
  const o = c.createOscillator();
  o.frequency.value = mtof(n);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(musicBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// ii–V–I–vi in C, with 9ths and 13ths: Dm9, G13, Cmaj9, Am9
const CHORDS = [
  { root: 38, notes: [53, 57, 60, 64] },
  { root: 43, notes: [53, 59, 64, 69] },
  { root: 36, notes: [52, 55, 59, 62] },
  { root: 45, notes: [55, 60, 64, 71] },
];
// 16-step drum pattern (one bar): kick, snare, hat velocities
const K = [1, 0, 0, 0, 0, 0, 0, 0.7, 0, 0, 1, 0, 0, 0, 0, 0];
const S = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
const HH = [0.12, 0, 0.07, 0, 0.12, 0, 0.07, 0.05, 0.12, 0, 0.07, 0, 0.12, 0, 0.07, 0.09];

// Each stop gets its own twist on the loop (switches at the next bar), and
// its own lead melody on its own instrument:
// 0 intro: flute · 1 kiosco: bouncy plucks, rim clicks, busier hats ·
// 2 studio: muffled, low electric-piano line · 3 roof and garden: bell melody ·
// 4 mango tree: half-time, slow sax · 5 projects: chords up high + synth arpeggio
// One entry per stop, in order: keep in step with STOPS in scene/stops.ts.
type Lead = "flute" | "pluck" | "rhodes" | "bell" | "marimba" | "sax" | "synth";
// melody: one list per bar (4 bars, over Dm9 G13 Cmaj9 Am9) of [step, midi, length in steps]
type Phrase = [number, number, number][][];
type Variant = { tone: number; lp: number; half?: boolean; rim?: boolean; busyHat?: boolean; shaker?: boolean; lift?: number; sparseHat?: boolean; lead: Lead; melody: Phrase };
const VARIANTS: Variant[] = [
  {
    tone: 1400, lp: 5200, lead: "flute",
    melody: [[[0, 69, 4], [6, 72, 2], [8, 74, 6]], [[0, 71, 3], [4, 74, 4], [10, 72, 4]], [[0, 72, 6], [8, 67, 2], [10, 71, 4]], [[0, 69, 8], [12, 67, 2]]],
  },
  {
    tone: 2100, lp: 7000, rim: true, busyHat: true, lead: "pluck",
    melody: [[[0, 74, 1], [3, 77, 1], [6, 76, 2], [10, 74, 2], [14, 72, 1]], [[0, 71, 1], [3, 74, 1], [6, 77, 2], [10, 76, 3]], [[0, 76, 1], [3, 79, 1], [6, 76, 2], [10, 72, 2], [13, 71, 2]], [[0, 72, 2], [4, 69, 2], [7, 72, 1], [10, 76, 4]]],
  },
  {
    tone: 850, lp: 2200, sparseHat: true, lead: "rhodes",
    melody: [[[0, 62, 8]], [[4, 65, 8]], [[0, 64, 6], [8, 67, 6]], [[0, 60, 12]]],
  },
  {
    tone: 1500, lp: 5600, lead: "bell",
    melody: [[[2, 81, 2], [9, 84, 2]], [[2, 79, 2], [9, 83, 2]], [[2, 79, 2], [9, 76, 2], [13, 74, 2]], [[2, 76, 2], [9, 72, 4]]],
  },
  {
    tone: 1100, lp: 4200, half: true, lead: "sax",
    melody: [[[0, 57, 10]], [[0, 59, 4], [8, 62, 8]], [[0, 64, 12]], [[0, 60, 4], [8, 57, 8]]],
  },
  {
    tone: 1700, lp: 6000, lift: 12, lead: "synth",
    melody: [[[0, 81, 2], [4, 77, 2], [8, 84, 2], [12, 81, 2]], [[0, 83, 2], [4, 79, 2], [8, 86, 2], [12, 83, 2]], [[0, 84, 2], [4, 79, 2], [8, 88, 2], [12, 86, 2]], [[0, 84, 2], [4, 81, 2], [8, 79, 4]]],
  },
];
let variant = VARIANTS[0];
function bell(t: number, n: number) {
  const c = ctx!;
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.value = mtof(n);
  const o2 = c.createOscillator();
  o2.frequency.value = mtof(n) * 3.01;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  const g2 = c.createGain();
  g2.gain.value = 0.25;
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(tone);
  o.start(t);
  o2.start(t);
  o.stop(t + 1.5);
  o2.stop(t + 1.5);
}

// One lead note on the stop's instrument.
function lead(kind: Lead, t: number, n: number, dur: number) {
  if (kind === "bell") return bell(t, n);
  const c = ctx!;
  const f0 = mtof(n);
  const g = c.createGain();
  const out = c.createBiquadFilter();
  out.type = "lowpass";
  out.frequency.value = kind === "sax" ? 1300 : kind === "synth" ? 2600 : 6000;
  out.Q.value = kind === "sax" ? 2 : 0.7;
  g.connect(out).connect(tone);
  const osc = (type: OscillatorType, mult = 1, level = 1) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f0 * mult;
    const og = c.createGain();
    og.gain.value = level;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + dur + 0.6);
    return o;
  };
  const vibrato = (o: OscillatorNode, depth: number) => {
    const l = c.createOscillator();
    l.frequency.value = 5.2;
    const lg = c.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(depth, t + 0.35);
    l.connect(lg).connect(o.detune);
    l.start(t);
    l.stop(t + dur + 0.6);
  };
  const env = (peak: number, attack: number, release: number, sustain = true) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    if (sustain) g.gain.setValueAtTime(peak * 0.8, t + Math.max(dur - 0.02, attack + 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (sustain ? dur : attack) + release);
  };
  switch (kind) {
    case "flute": {
      vibrato(osc("sine"), 14);
      osc("sine", 2, 0.12);
      env(0.045, 0.07, 0.25);
      noiseHitTo(t, 0.08, 2500, 0.012, g); // breath
      break;
    }
    case "pluck":
      osc("triangle");
      osc("sine", 2, 0.3);
      env(0.07, 0.005, 0.28, false);
      break;
    case "rhodes":
      osc("sine");
      osc("sine", 1.002, 0.8);
      osc("triangle", 4, 0.05);
      env(0.06, 0.02, 0.6);
      break;
    case "marimba":
      osc("sine");
      osc("sine", 3.93, 0.25);
      env(0.07, 0.004, 0.35, false);
      break;
    case "sax":
      vibrato(osc("sawtooth"), 18);
      osc("square", 1.001, 0.3);
      env(0.022, 0.12, 0.3);
      break;
    case "synth":
      osc("square");
      osc("sawtooth", 1.005, 0.5);
      env(0.018, 0.01, 0.2);
      break;
  }
}

// A short filtered noise burst into a given node (flute breath).
function noiseHitTo(t: number, dur: number, freq: number, v: number, dest: AudioNode) {
  const c = ctx!;
  const s = c.createBufferSource();
  s.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

function schedule() {
  if (!ctx || !on) return;
  const c = ctx;
  const now = c.currentTime;
  const targetGain = 0.32 + 0.4 * kioscoFocus();
  if (Math.abs(targetGain - lastMusicGain) > 0.002) {
    lastMusicGain = targetGain;
    musicBus.gain.setTargetAtTime(targetGain, now, 0.4);
  }
  if (now >= nextBird) {
    nextBird = now + 7 + Math.random() * 10;
    bird(now + 0.05);
  }
  // If the main thread stalled longer than LOOKAHEAD (or the tab resumed after
  // sleeping), advance cleanly to the next grid slot instead of dumping a burst
  // of overdue notes on top of `now`.
  if (nextTime < now - 0.05) {
    const skipped = Math.ceil((now + 0.04 - nextTime) / STEP);
    nextTime += skipped * STEP;
    step += skipped;
  }
  while (nextTime < now + LOOKAHEAD) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % 4;
    if (s === 0) {
      const stops = STOPS;
      const i = Math.round(scrollState.progress * (stops - 1));
      variant = VARIANTS[Math.max(0, Math.min(VARIANTS.length - 1, i))];
      tone.frequency.setTargetAtTime(variant.tone, nextTime, 0.5);
      lpf.frequency.setTargetAtTime(variant.lp, nextTime, 0.5);
    }
    const v = variant;
    // lazy swing on the off 16ths
    const t = Math.max(now, nextTime + (s % 2 ? STEP * 0.18 : 0) + (Math.random() - 0.5) * 0.006);
    if (v.half) {
      if (s === 0 || s === 11) kick(t, s ? 0.6 : 1);
      if (s === 8) snare(t);
    } else {
      if (K[s]) kick(t, K[s]);
      if (S[s]) snare(t);
    }
    const hv = v.busyHat && s % 2 ? 0.06 : HH[s];
    if (hv && !(v.sparseHat && s % 4)) hat(t, hv * (0.8 + Math.random() * 0.4));
    if (v.rim && (s === 3 || s === 14)) noiseHit(t, 0.03, "bandpass", 3200, 4, 0.25);
    if (v.shaker) noiseHit(t, 0.06, "bandpass", 6000, 1.2, s % 4 === 2 ? 0.07 : 0.035);
    for (const [at, n, len] of v.melody[bar]) if (at === s) lead(v.lead, t, n, len * STEP);
    const ch = CHORDS[bar];
    const up = (n: number) => n + (v.lift ?? 0);
    if (s === 0) keys(t, ch.notes.map(up), BEAT * 3.6);
    if (s === 10) keys(t, ch.notes.slice(1).map(up), BEAT * 1.4);
    if (s === 0) bass(t, ch.root, BEAT * 1.6);
    if (s === 7) bass(t, ch.root + 7, BEAT * 0.5);
    if (s === 10) bass(t, ch.root + 12, BEAT * 1.2);
    // vinyl crackle: a few random ticks per step
    for (let k = 0; k < 2; k++)
      if (Math.random() < 0.35) noiseHit(t + Math.random() * STEP, 0.008, "highpass", 2500, 0.5, 0.03 + Math.random() * 0.05);
    nextTime += STEP;
    step++;
  }
}

// Drive scheduling from a tiny off-main-thread Web Worker timer (falling back
// to setInterval if blocked or unsupported), so UI/WebGL contention doesn't
// starve the clock.
let clockUrl = "";
function startClock() {
  stopClock();
  try {
    const blob = new Blob(
      ["let t=0;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data);};"],
      { type: "text/javascript" },
    );
    const url = URL.createObjectURL(blob);
    clockUrl = url;
    const w = new Worker(url);
    let alive = false;
    w.onmessage = () => {
      if (!alive) {
        alive = true;
        if (clockUrl === url) {
          URL.revokeObjectURL(url);
          clockUrl = "";
        }
      }
      schedule();
    };
    w.onerror = () => {
      if (clockWorker !== w) return;
      stopClock();
      if (on) timer = window.setInterval(schedule, TICK_MS);
    };
    w.postMessage(TICK_MS);
    clockWorker = w;
  } catch {
    timer = window.setInterval(schedule, TICK_MS);
  }
}
function stopClock() {
  if (clockWorker) {
    clockWorker.postMessage(0);
    clockWorker.terminate();
    clockWorker = null;
  }
  if (clockUrl) {
    URL.revokeObjectURL(clockUrl);
    clockUrl = "";
  }
  if (timer) {
    clearInterval(timer);
    timer = 0;
  }
}

// Ambient: a slow sea/wind wash (filtered noise breathing in and out) and birds.
function startAmbient() {
  const c = ctx!;
  const s = c.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 500;
  const g = c.createGain();
  g.gain.value = 0.175; // half as loud as first version (Ocee's ask)
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.09; // one swell every ~11 s, like small waves
  const lg = c.createGain();
  lg.gain.value = 0.125;
  lfo.connect(lg).connect(g.gain);
  const lf2 = c.createGain();
  lf2.gain.value = 250;
  lfo.connect(lf2).connect(f.frequency);
  s.connect(f).connect(g).connect(ambBus);
  s.start();
  lfo.start();
}
function bird(t: number) {
  const c = ctx!;
  const n = 2 + Math.floor(Math.random() * 3);
  const base = 2600 + Math.random() * 1400;
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    const tt = t + i * (0.11 + Math.random() * 0.05);
    o.frequency.setValueAtTime(base, tt);
    o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), tt + 0.06);
    g.gain.setValueAtTime(0.0001, tt);
    g.gain.exponentialRampToValueAtTime(0.03, tt + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08);
    o.connect(g).connect(ambBus);
    o.start(tt);
    o.stop(tt + 0.1);
  }
}

// How close the camera is to the kiosco stop (1 at the kiosco, 0 a stop away).
function kioscoFocus() {
  const stops = STOPS;
  const p = scrollState.progress * (stops - 1);
  return Math.max(0, 1 - Math.abs(p - KIOSCO_STOP));
}

function build() {
  // "playback" requests a larger hardware audio buffer so heavy 3D/image
  // loading doesn't cause buffer underruns or tempo drag.
  let c: AudioContext;
  try {
    c = new AudioContext({ latencyHint: "playback" });
  } catch {
    c = new AudioContext();
  }
  ctx = c;
  noise = noiseBuffer(c);
  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);
  // music: everything through a gentle low-pass + slow "wow" for that tape feel
  musicBus = c.createGain();
  musicBus.gain.value = 0.32;
  const lp = (lpf = c.createBiquadFilter());
  lp.type = "lowpass";
  lp.frequency.value = 5200;
  analyser = c.createAnalyser();
  analyser.fftSize = 256;
  musicBus.connect(lp).connect(master);
  musicBus.connect(analyser);
  tone = c.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1400;
  const wow = c.createDelay();
  wow.delayTime.value = 0.01;
  const wl = c.createOscillator();
  wl.frequency.value = 0.5;
  const wg = c.createGain();
  wg.gain.value = 0.0015;
  wl.connect(wg).connect(wow.delayTime);
  wl.start();
  tone.connect(wow).connect(musicBus);
  ambBus = c.createGain();
  ambBus.gain.value = 0.5;
  ambBus.connect(master);
  startAmbient();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && on) schedule();
  });
}

let suspendTimer = 0;
export function setSound(next: boolean) {
  if (next && !ctx) build();
  if (!ctx) return;
  const c = ctx;
  on = next;
  clearTimeout(suspendTimer);
  if (on) {
    void c.resume();
    // restart the sequencer if it was paused
    if (!clockWorker && !timer) {
      lastMusicGain = -1;
      nextTime = c.currentTime + 0.08;
      nextBird = c.currentTime + 7 + Math.random() * 10;
      startClock();
      schedule();
    }
  } else {
    // muted: stop scheduling notes and stop the audio clock after the fade,
    // so nothing keeps running in the background
    stopClock();
    if (car) scheduleCarCleanup();
    suspendTimer = window.setTimeout(() => {
      if (!on) void c.suspend();
    }, 600);
  }
  master.gain.setTargetAtTime(on ? 0.8 : 0, c.currentTime, on ? 0.3 : 0.12);
  listeners.forEach((fn) => fn(on));
}

// Loudness of the beat right now, 0..~1 (for the speaker cones).
// Cached per ~16 ms so both wall speakers share a single analyser read.
export function musicLevel() {
  if (!ctx || !on) return 0;
  const now = ctx.currentTime;
  if (now - cachedLevelAt < 0.015) return cachedLevel;
  cachedLevelAt = now;
  analyser.getFloatTimeDomainData(levelBuf);
  let sum = 0;
  for (let i = 0; i < levelBuf.length; i++) sum += levelBuf[i] * levelBuf[i];
  cachedLevel = Math.min(1, Math.sqrt(sum / levelBuf.length) * 3);
  return cachedLevel;
}

// Sound is opt-in: nothing plays until the visitor presses the Sound button.
export function toggleSound() {
  setSound(!on);
}
export function stopAll() {
  stopClock();
  destroyCar();
}

// Electric 2CV driving by: a motor whine (two detuned tones + a high
// inverter harmonic) over soft tyre roar, panned and pitched by the car.
// Built on demand and torn down after the car passes so idle oscillators
// never stay running on the audio thread.
let car: {
  g: GainNode;
  pan: StereoPannerNode;
  whine: OscillatorNode[];
  roar: BiquadFilterNode;
  noiseSrc: AudioBufferSourceNode;
  fading: boolean;
} | null = null;
let carCleanupTimer = 0;

function destroyCar() {
  clearTimeout(carCleanupTimer);
  carCleanupTimer = 0;
  if (!car) return;
  const old = car;
  car = null;
  for (const o of old.whine) {
    try { o.stop(); } catch {}
    o.disconnect();
  }
  try { old.noiseSrc.stop(); } catch {}
  old.noiseSrc.disconnect();
  old.roar.disconnect();
  old.g.disconnect();
  old.pan.disconnect();
}

function scheduleCarCleanup() {
  if (!car || car.fading) return;
  car.fading = true;
  if (ctx) car.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  clearTimeout(carCleanupTimer);
  carCleanupTimer = window.setTimeout(destroyCar, 450);
}

function buildCar() {
  const c = ctx!;
  const g = c.createGain();
  g.gain.value = 0;
  const pan = c.createStereoPanner();
  g.connect(pan).connect(ambBus);
  const whine = [
    [420, "sawtooth", 0.05],
    [423, "sine", 0.18],
    [1680, "sine", 0.05],
  ].map(([f, type, lv]) => {
    const o = c.createOscillator();
    o.type = type as OscillatorType;
    o.frequency.value = f as number;
    const og = c.createGain();
    og.gain.value = lv as number;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    o.connect(lp).connect(og).connect(g);
    o.start();
    return o;
  });
  const s = c.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const roar = c.createBiquadFilter();
  roar.type = "lowpass";
  roar.frequency.value = 700;
  const rg = c.createGain();
  rg.gain.value = 0.5;
  s.connect(roar).connect(rg).connect(g);
  s.start();
  car = { g, pan, whine, roar, noiseSrc: s, fading: false };
}
const WHINE_BASE = [420, 423, 1680];
/** level 0..1, pitch ≈1 (Doppler-ish factor), pan -1..1 */
export function carSound(level: number, pitch: number, pan: number) {
  if (!ctx || !on) {
    if (car && level <= 0) destroyCar();
    return;
  }
  if (level <= 0) {
    scheduleCarCleanup();
    return;
  }
  clearTimeout(carCleanupTimer);
  carCleanupTimer = 0;
  if (!car) buildCar();
  car!.fading = false;
  const t = ctx.currentTime;
  car!.g.gain.setTargetAtTime(level * 0.9, t, 0.08);
  car!.pan.pan.setTargetAtTime(pan, t, 0.08);
  car!.whine.forEach((o, i) => o.frequency.setTargetAtTime(WHINE_BASE[i] * pitch, t, 0.1));
  car!.roar.frequency.setTargetAtTime(500 + level * 900, t, 0.1);
}

// The 2CV's horn: one short, cheerful two-note "meep" through a small, boxy
// speaker. Silent while the sound is off, like everything else.
export function honk(pan = 0) {
  if (ctx && on) honkInto(ctx, ambBus, pan);
}
export function honkInto(c: AudioContext, dest: AudioNode, pan = 0) {
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.34, t + 0.012);
  out.gain.setValueAtTime(0.34, t + 0.15);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  const box = c.createBiquadFilter();
  box.type = "bandpass";
  box.frequency.value = 1150;
  box.Q.value = 0.8;
  const side = c.createStereoPanner();
  side.pan.value = pan;
  box.connect(out).connect(side).connect(dest);
  for (const f of [415, 523]) {
    const o = c.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    o.connect(box);
    o.start(t);
    o.stop(t + 0.26);
  }
}
