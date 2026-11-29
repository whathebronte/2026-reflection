/**
 * The sound of the paper burning, made entirely in the browser with the Web Audio API.
 * There are no audio files: every part is shaped from random noise.
 *
 * Real fire is three sounds at once (after Andy Farnell's "Designing Sound"):
 * - Lapping: a soft low-mid roar and a breathy mid "whoosh" that swell and sag as the flames lick.
 * - Crackling: little pops from the paper splitting. They come in bursts, not evenly, and most
 *   are tiny ticks, some are crackles and a very few are proper snaps.
 * - Hiss: a quiet, flickering high hiss from the hot gas.
 * Before the fire there is a match strike as the button is pressed, and a soft "fwump" when the
 * paper catches.
 *
 * Phone speakers can't play deep bass, so the body of the sound sits above about 250 Hz.
 * The whole thing is kept gentle, because it plays as a surprise.
 */

/** Times in seconds from the press. They line up with the burn screen's animation. */
const CATCH_AT = 0.6;
/** The sound has faded to silence by here. */
const TOTAL = 9;
/** The most crackle pops in one burn, to keep the work small on phones. */
export const MAX_POPS = 220;
/** How many pops we aim for on average, before the cap. */
const TARGET_PRIMARY_POPS = 118;
/** Rate of the hand-drawn volume and filter curves, in points per second. */
const CONTROL_RATE = 200;

/** Loudness of each layer. Balanced by rendering the sound offline and measuring it. */
const LEVEL = {
  roar: 0.42,
  whoosh: 0.3,
  hiss: 0.07,
  crackle: 0.85,
  smoulder: 0.1,
  strike: 0.5,
  flare: 0.14,
  fwump: 0.45,
  thump: 0.07,
  master: 1.08,
};

export interface BurnSoundHandle {
  /** When the sound has finished, on the context's clock. */
  endAt: number;
  /** Stops every part of the sound at `when` (defaults to straight away). */
  stop(when?: number): void;
}

/** One crackle pop: when it happens, which kind it is and how it is varied. */
export interface Pop {
  time: number;
  kind: PopKind;
  variant: number;
  gain: number;
  rate: number;
  pan: number;
}

/** 0: a tiny high tick. 1: a crackle. 2: a rare loud snap with some body. */
export type PopKind = 0 | 1 | 2;

const VARIANTS: Record<PopKind, number> = { 0: 4, 1: 4, 2: 3 };

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * How strongly the flames are going, from 0 to 1, at `t` seconds after the press.
 * The paper catches, the fire spreads to its biggest in the middle of the burn, then dies down.
 */
export function flameIntensity(t: number): number {
  const u = t - CATCH_AT;
  if (u <= 0) return 0;
  const grow = 0.28 * smoothstep(0, 0.25, u) + 0.72 * Math.pow(smoothstep(0.15, 3.5, u), 0.8);
  const fade = 1 - smoothstep(4.8, 7.1, u);
  return grow * fade;
}

/** The glowing edges after the flames are gone: only a few soft ticks are left. */
export function emberIntensity(t: number): number {
  const u = t - CATCH_AT;
  return smoothstep(4.9, 6.4, u) * (1 - smoothstep(6.4, 8.1, u));
}

/**
 * Smooth random wandering between 0 and 1, sampled at the control rate.
 * Its turning points are spaced unevenly so it never sounds like a regular wobble.
 */
function wander(random: () => number, hz: number, seconds: number): Float32Array {
  const n = Math.ceil(seconds * CONTROL_RATE) + 1;
  const out = new Float32Array(n);
  let t0 = 0;
  let v0 = random();
  let t1 = (0.4 + random() * 1.2) / hz;
  let v1 = random();
  for (let i = 0; i < n; i++) {
    const t = i / CONTROL_RATE;
    while (t > t1) {
      t0 = t1;
      v0 = v1;
      t1 = t0 + (0.4 + random() * 1.2) / hz;
      v1 = random();
    }
    const f = (1 - Math.cos(((t - t0) / (t1 - t0)) * Math.PI)) / 2;
    out[i] = v0 + (v1 - v0) * f;
  }
  return out;
}

/** Samples a function of time into a curve for `setValueCurveAtTime`. */
function curve(seconds: number, fn: (t: number, i: number) => number): Float32Array {
  const n = Math.ceil(seconds * CONTROL_RATE) + 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / CONTROL_RATE, i);
  return out;
}

/**
 * Plans every crackle pop. Pops arrive at a rate that follows the flames, and that rate is
 * itself nudged up and down at random, so they bunch up. Some pops set off a quick little run
 * of smaller ones, as paper does when a fibre splits. Loudness has a long tail: mostly tiny,
 * now and then loud.
 */
export function planCrackles(random: () => number = Math.random): Pop[] {
  const activity = wander(random, 2.2, TOTAL);
  const rateAt = (t: number) => {
    const a = activity[Math.min(activity.length - 1, Math.round(t * CONTROL_RATE))];
    // Cubing the wander gives long quiet stretches and short busy bursts.
    const burst = 0.1 + 3 * a * a * a;
    return (Math.pow(flameIntensity(t), 1.3) + 0.6 * emberIntensity(t)) * burst;
  };
  // Scale the rate so the expected number of first pops is about the target.
  let total = 0;
  let peak = 0;
  const step = 0.01;
  for (let t = 0; t < TOTAL; t += step) {
    const r = rateAt(t);
    total += r * step;
    peak = Math.max(peak, r);
  }
  const scale = TARGET_PRIMARY_POPS / Math.max(total, 1e-6);
  const maxRate = peak * scale;

  const pops: Pop[] = [];
  const add = (time: number, gain: number, embers: boolean) => {
    if (time >= TOTAL - 0.6) return;
    // The loudest snaps only come when the fire is at its fiercest. Ember pops stay small,
    // and get softer still as the embers die.
    const g = embers
      ? Math.min(gain, 0.15 * (0.25 + 0.75 * emberIntensity(time)))
      : Math.min(gain, 0.2 + 0.35 * flameIntensity(time));
    const kind: PopKind = g > 0.42 ? 2 : g > 0.1 ? 1 : 0;
    const spread = kind === 0 ? 0.6 : kind === 1 ? 0.4 : 0.25;
    pops.push({
      time,
      kind,
      variant: Math.floor(random() * VARIANTS[kind]),
      gain: g,
      rate: 1 - spread / 2 + random() * spread,
      pan: (random() * 2 - 1) * (kind === 2 ? 0.45 : 0.75),
    });
  };
  // A Poisson process with a changing rate, made by "thinning": propose at the top rate and
  // keep each one with the chance of the rate at that moment.
  let t = CATCH_AT;
  while (true) {
    t += -Math.log(1 - random()) / maxRate;
    if (t >= TOTAL) break;
    if (random() * maxRate > rateAt(t) * scale) continue;
    const embers = flameIntensity(t) < 0.12 && emberIntensity(t) > 0;
    // Long-tailed loudness (a Pareto spread): many tiny ticks, a few loud ones.
    const gain = 0.045 * Math.pow(1 - random(), -1 / 1.25);
    add(t, gain, embers);
    if (!embers && random() < 0.42) {
      // A short follow-on run of smaller pops right after this one.
      let at = t;
      let g = gain;
      do {
        at += 0.006 + -Math.log(1 - random()) * 0.03;
        g *= 0.35 + random() * 0.5;
        add(at, Math.max(g, 0.03 + random() * 0.04), false);
      } while (random() < 0.55);
    }
  }
  // Keep the count within the cap by dropping pops at random, so the timing stays natural.
  while (pops.length > MAX_POPS) pops.splice(Math.floor(random() * pops.length), 1);
  return pops.sort((a, b) => a.time - b.time);
}

/** A simple two-pole filter (the standard "biquad" from audio cookbooks), run in place. */
function filter(
  x: Float32Array,
  type: 'lowpass' | 'highpass' | 'bandpass',
  freq: number,
  q: number,
  sampleRate: number,
): Float32Array {
  const w = (2 * Math.PI * Math.min(freq, sampleRate * 0.45)) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number;
  let b1: number;
  let b2: number;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}

/** A burst of noise that dies away with time constant `tau` seconds. */
function decayingNoise(random: () => number, n: number, sampleRate: number, tau: number) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    // A very short rise so the start is sharp but not a hard digital click.
    const rise = Math.min(1, t / 0.00015);
    out[i] = (random() * 2 - 1) * rise * Math.exp(-t / tau);
  }
  return out;
}

function normalise(x: Float32Array): Float32Array {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < x.length; i++) x[i] /= peak;
  // Fade the last few samples so no pop ends on a step.
  const tail = Math.min(32, x.length);
  for (let i = 0; i < tail; i++) x[x.length - 1 - i] *= i / tail;
  return x;
}

/** Builds the few pop sounds that every crackle is made from. */
export function makePopSounds(random: () => number, sampleRate: number): Float32Array[][] {
  const ms = (v: number) => Math.round((v / 1000) * sampleRate);
  const ticks: Float32Array[] = [];
  const crackles: Float32Array[] = [];
  const snaps: Float32Array[] = [];
  for (let v = 0; v < VARIANTS[0]; v++) {
    // A tiny, bright tick: a few milliseconds of high noise.
    const x = decayingNoise(random, ms(6), sampleRate, 0.0007 + random() * 0.0005);
    filter(x, 'highpass', 3000, 0.7, sampleRate);
    filter(x, 'bandpass', 3800 + random() * 3000, 1.1, sampleRate);
    ticks.push(normalise(x));
  }
  for (let v = 0; v < VARIANTS[1]; v++) {
    // A crackle: about 10 ms of noise ringing in a band between 1.5 and 4.5 kHz.
    const x = decayingNoise(random, ms(22), sampleRate, 0.0026 + random() * 0.0012);
    const click = decayingNoise(random, ms(22), sampleRate, 0.0004);
    filter(x, 'bandpass', 1500 + random() * 3000, 1.6 + random() * 1.2, sampleRate);
    filter(click, 'highpass', 2000, 0.7, sampleRate);
    for (let i = 0; i < x.length; i++) x[i] = x[i] * 3 + click[i] * 0.8;
    crackles.push(normalise(x));
  }
  for (let v = 0; v < VARIANTS[2]; v++) {
    // A snap: a sharp broadband crack with a little woody body (200 to 900 Hz), about 25 ms.
    const n = ms(48);
    const crack = decayingNoise(random, n, sampleRate, 0.0009);
    filter(crack, 'highpass', 600, 0.7, sampleRate);
    const body = decayingNoise(random, n, sampleRate, 0.0075 + random() * 0.003);
    filter(body, 'bandpass', 320 + random() * 450, 1.4, sampleRate);
    const ring = decayingNoise(random, n, sampleRate, 0.003);
    filter(ring, 'bandpass', 1800 + random() * 1500, 2, sampleRate);
    const b = normalise(body);
    const c = normalise(crack);
    const r = normalise(ring);
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = c[i] + b[i] * 0.55 + r[i] * 0.4;
    snaps.push(normalise(x));
  }
  return [ticks, crackles, snaps];
}

/**
 * Mixes every planned pop into one stereo buffer, so the browser plays a single sound for all
 * the crackling instead of hundreds of separate ones. Each pop is pitched, scaled and panned.
 */
export function renderCrackles(
  ctx: BaseAudioContext,
  pops: Pop[],
  random: () => number,
): AudioBuffer {
  const sr = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(TOTAL * sr), sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const sounds = makePopSounds(random, sr);
  for (const pop of pops) {
    const src = sounds[pop.kind][pop.variant];
    const angle = ((pop.pan + 1) / 2) * (Math.PI / 2);
    const gl = Math.cos(angle) * pop.gain;
    const gr = Math.sin(angle) * pop.gain;
    const start = Math.round(pop.time * sr);
    const length = Math.floor((src.length - 1) / pop.rate);
    for (let i = 0; i < length && start + i < left.length; i++) {
      // Reading the pop faster or slower shifts its pitch, like playbackRate does.
      const pos = i * pop.rate;
      const k = Math.floor(pos);
      const f = pos - k;
      const v = src[k] + (src[k + 1] - src[k]) * f;
      left[start + i] += v * gl;
      right[start + i] += v * gr;
    }
  }
  return buffer;
}

/** A few seconds of stereo white noise that the steady layers are filtered from. */
function makeNoise(ctx: BaseAudioContext, random: () => number): AudioBuffer {
  const sr = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(3.3 * sr), sr);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  }
  return buffer;
}

/**
 * Builds and schedules the whole burn sound, starting at `startAt` on the context's clock.
 * Works on a live AudioContext or an OfflineAudioContext (for rendering in tests).
 * Pass `random` to get the same sound every time.
 */
export function scheduleBurnSound(
  ctx: BaseAudioContext,
  out: AudioNode,
  startAt: number,
  random: () => number = Math.random,
): BurnSoundHandle {
  const endAt = startAt + TOTAL;
  const sources: AudioScheduledSourceNode[] = [];
  const noise = makeNoise(ctx, random);

  const noiseFrom = (offset: number, from = startAt, until = endAt) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.start(from, offset % noise.duration);
    src.stop(until);
    sources.push(src);
    return src;
  };
  const biquad = (type: BiquadFilterType, freq: number, q: number) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  const gainNode = (value = 0) => {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  };
  const chain = (...nodes: AudioNode[]) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    nodes[nodes.length - 1].connect(out);
  };

  // Lapping: the flames swell and sag in slow, uneven waves, with the odd surge.
  const slow = wander(random, 1.4, TOTAL);
  const medium = wander(random, 4.5, TOTAL);
  const lap = curve(TOTAL, (_, i) =>
    Math.pow(0.25 + 0.75 * (0.65 * slow[i] + 0.35 * medium[i]), 1.4),
  );
  const breath = wander(random, 2.6, TOTAL);
  const flicker = wander(random, 24, TOTAL);
  const flicker2 = wander(random, 9, TOTAL);

  // The roar: low-mid noise, brighter when the flames surge.
  const roarLow = biquad('highpass', 280, 0.7);
  const roarHigh = biquad('lowpass', 500, 0.6);
  const roarGain = gainNode();
  chain(noiseFrom(0), roarLow, roarHigh, roarGain);
  roarHigh.frequency.setValueCurveAtTime(
    curve(TOTAL, (t, i) => 420 + 650 * flameIntensity(t) * lap[i]),
    startAt,
    TOTAL,
  );
  roarGain.gain.setValueCurveAtTime(
    curve(TOTAL, (t, i) => LEVEL.roar * flameIntensity(t) * (0.2 + 0.8 * lap[i])),
    startAt,
    TOTAL,
  );

  // The whoosh: a breathy mid band that moves on its own, a little out of step with the roar.
  const whooshBand = biquad('bandpass', 1100, 0.8);
  const whooshGain = gainNode();
  chain(noiseFrom(1.3), whooshBand, whooshGain);
  whooshBand.frequency.setValueCurveAtTime(
    curve(TOTAL, (t, i) => 750 + 900 * breath[i] * (0.4 + 0.6 * flameIntensity(t))),
    startAt,
    TOTAL,
  );
  whooshGain.gain.setValueCurveAtTime(
    curve(
      TOTAL,
      (t, i) => LEVEL.whoosh * flameIntensity(t) * (0.15 + 0.85 * breath[i] * breath[i]),
    ),
    startAt,
    TOTAL,
  );

  // The hiss: quiet high noise with a quick, irregular flicker.
  const hissLow = biquad('highpass', 4500, 0.7);
  const hissHigh = biquad('lowpass', 8000, 0.7);
  const hissGain = gainNode();
  chain(noiseFrom(2.1), hissLow, hissHigh, hissGain);
  hissGain.gain.setValueCurveAtTime(
    curve(
      TOTAL,
      (t, i) =>
        LEVEL.hiss * flameIntensity(t) * (0.3 + 0.7 * flicker[i] * (0.5 + 0.5 * flicker2[i])),
    ),
    startAt,
    TOTAL,
  );

  // The smoulder: once the flames are gone, a faint soft breath from the glowing edges.
  const smoulderBand = biquad('bandpass', 650, 0.7);
  const smoulderGain = gainNode();
  chain(noiseFrom(1.7), smoulderBand, smoulderGain);
  smoulderGain.gain.setValueCurveAtTime(
    curve(TOTAL, (t, i) => LEVEL.smoulder * emberIntensity(t) * (0.3 + 0.7 * breath[i])),
    startAt,
    TOTAL,
  );

  // The crackling, all mixed into one buffer ahead of time.
  const crackle = ctx.createBufferSource();
  crackle.buffer = renderCrackles(ctx, planCrackles(random), random);
  crackle.start(startAt);
  crackle.stop(endAt);
  sources.push(crackle);
  chain(crackle, gainNode(LEVEL.crackle));

  // The match strike: a rough scratch whose pitch rises over about 150 ms.
  const strikeBand = biquad('bandpass', 1400, 1.6);
  const strikeGain = gainNode();
  chain(noiseFrom(0.4, startAt, startAt + 0.6), strikeBand, strikeGain);
  strikeBand.frequency.setValueAtTime(1400, startAt);
  strikeBand.frequency.exponentialRampToValueAtTime(5200, startAt + 0.15);
  strikeGain.gain.setValueCurveAtTime(
    curve(0.16, (t) => {
      const shape = smoothstep(0, 0.012, t) * (1 - smoothstep(0.11, 0.16, t));
      // Grainy: the match head grinds against the box in tiny uneven bumps.
      return LEVEL.strike * shape * (0.25 + 0.75 * Math.pow(random(), 1.5));
    }),
    startAt,
    0.16,
  );

  // The match flaring into life just after the scratch: a soft bright "pssh".
  const flareHigh = biquad('highpass', 1500, 0.7);
  const flareTop = biquad('lowpass', 6500, 0.7);
  const flareGain = gainNode();
  chain(noiseFrom(2.7, startAt, startAt + 1), flareHigh, flareTop, flareGain);
  flareGain.gain.setValueAtTime(0, startAt + 0.11);
  flareGain.gain.linearRampToValueAtTime(LEVEL.flare, startAt + 0.14);
  flareGain.gain.setTargetAtTime(LEVEL.flare * 0.25, startAt + 0.15, 0.12);
  flareGain.gain.setTargetAtTime(0, startAt + CATCH_AT, 0.08);

  // The "fwump" as the paper catches: noise opening up from dull to bright, then settling.
  const catchAt = startAt + CATCH_AT;
  const fwumpBand = biquad('lowpass', 380, 0.9);
  const fwumpFloor = biquad('highpass', 220, 0.7);
  const fwumpGain = gainNode();
  chain(noiseFrom(0.9, catchAt - 0.1, catchAt + 1.4), fwumpFloor, fwumpBand, fwumpGain);
  fwumpBand.frequency.setValueAtTime(380, catchAt - 0.05);
  fwumpBand.frequency.exponentialRampToValueAtTime(2600, catchAt + 0.22);
  fwumpBand.frequency.exponentialRampToValueAtTime(1100, catchAt + 0.8);
  fwumpGain.gain.setValueAtTime(0, catchAt - 0.05);
  fwumpGain.gain.linearRampToValueAtTime(LEVEL.fwump, catchAt + 0.06);
  fwumpGain.gain.setTargetAtTime(0, catchAt + 0.1, 0.2);

  // A short, soft thump under it, pitched where small speakers can still give a hint of it.
  const thump = ctx.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(180, catchAt - 0.02);
  thump.frequency.exponentialRampToValueAtTime(110, catchAt + 0.16);
  const thumpGain = gainNode();
  thumpGain.gain.setValueAtTime(0, catchAt - 0.02);
  thumpGain.gain.linearRampToValueAtTime(LEVEL.thump, catchAt + 0.015);
  thumpGain.gain.setTargetAtTime(0, catchAt + 0.03, 0.06);
  thump.start(catchAt - 0.02);
  thump.stop(catchAt + 0.6);
  sources.push(thump);
  chain(thump, thumpGain);

  return {
    endAt,
    stop(when?: number) {
      for (const src of sources) {
        try {
          src.stop(when ?? ctx.currentTime);
        } catch {
          // Already stopped.
        }
      }
    },
  };
}

/**
 * The shared output stage: cuts rumble a phone can't play anyway, gently evens out peaks and
 * sets the overall level. Returns the node to connect the sound into.
 */
export function createMasterChain(ctx: BaseAudioContext, destination: AudioNode): AudioNode {
  const rumble = ctx.createBiquadFilter();
  rumble.type = 'highpass';
  rumble.frequency.value = 110;
  rumble.Q.value = 0.7;
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -16;
  squash.knee.value = 10;
  squash.ratio.value = 4;
  squash.attack.value = 0.002;
  squash.release.value = 0.18;
  const level = ctx.createGain();
  level.gain.value = LEVEL.master;
  rumble.connect(squash);
  squash.connect(level);
  level.connect(destination);
  return rumble;
}

type AudioContextClass = new () => AudioContext;

function findAudioContext(): AudioContextClass | null {
  const scope = globalThis as {
    AudioContext?: AudioContextClass;
    webkitAudioContext?: AudioContextClass;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

/**
 * Plays the burn sound on the device's speakers. Everything fails silently: on a browser
 * without Web Audio, or one that blocks it, the burn simply happens without sound.
 */
export class BurnSound {
  private ctx: AudioContext | null = null;
  private input: AudioNode | null = null;
  private voice: GainNode | null = null;
  private handle: BurnSoundHandle | null = null;
  private isMuted = false;

  get muted(): boolean {
    return this.isMuted;
  }

  set muted(value: boolean) {
    this.isMuted = value;
    if (value) this.stop();
  }

  /**
   * Gets audio ready. Call this straight inside the click or tap handler, before any waiting,
   * because browsers only let a page start sound in direct response to the user.
   */
  prime(): void {
    if (this.isMuted) return;
    try {
      if (!this.ctx) {
        const Ctor = findAudioContext();
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.input = createMasterChain(this.ctx, this.ctx.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => undefined);
      // Older iPhones only unlock audio once something has actually played in the tap.
      const blip = this.ctx.createBufferSource();
      blip.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      blip.connect(this.ctx.destination);
      blip.start();
    } catch {
      this.ctx = null;
      this.input = null;
    }
  }

  /** Starts the burn sound now. Does nothing if muted or if audio isn't available. */
  play(): void {
    if (this.isMuted || !this.ctx || !this.input) return;
    this.stop(0);
    try {
      const voice = this.ctx.createGain();
      voice.connect(this.input);
      this.voice = voice;
      this.handle = scheduleBurnSound(this.ctx, voice, this.ctx.currentTime + 0.03);
    } catch {
      this.voice = null;
      this.handle = null;
    }
  }

  /** Fades out whatever is playing over `fade` seconds. */
  stop(fade = 0.12): void {
    const ctx = this.ctx;
    const voice = this.voice;
    const handle = this.handle;
    this.voice = null;
    this.handle = null;
    if (!ctx || !voice || !handle) return;
    try {
      const now = ctx.currentTime;
      voice.gain.cancelScheduledValues(now);
      voice.gain.setValueAtTime(voice.gain.value, now);
      voice.gain.linearRampToValueAtTime(0, now + Math.max(fade, 0.005));
      handle.stop(now + fade + 0.02);
      setTimeout(() => voice.disconnect(), (fade + 0.1) * 1000);
    } catch {
      // Nothing more to do.
    }
  }

  /** Stops the sound and lets the browser free the audio device. */
  dispose(): void {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    this.input = null;
    if (ctx) setTimeout(() => ctx.close().catch(() => undefined), 300);
  }
}
