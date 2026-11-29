import { afterEach, describe, expect, it } from 'vitest';
import {
  BurnSound,
  MAX_POPS,
  Pop,
  createMasterChain,
  emberIntensity,
  flameIntensity,
  planCrackles,
  scheduleBurnSound,
} from './burn-sound';

/** A small repeatable random number source, so every run of a test hears the same fire. */
function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type ParamEvent = [kind: string, value: number | Float32Array, time: number, extra?: number];

/** Stands in for an AudioParam and remembers every change scheduled on it. */
class FakeParam {
  value = 0;
  readonly events: ParamEvent[] = [];
  setValueAtTime(v: number, t: number) {
    this.events.push(['set', v, t]);
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.events.push(['linear', v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.events.push(['exp', v, t]);
  }
  setTargetAtTime(v: number, t: number, tau: number) {
    this.events.push(['target', v, t, tau]);
  }
  setValueCurveAtTime(v: Float32Array, t: number, d: number) {
    this.events.push(['curve', v, t, d]);
  }
  cancelScheduledValues() {
    this.events.length = 0;
  }
}

class FakeNode {
  readonly outputs: FakeNode[] = [];
  connect(n: FakeNode) {
    this.outputs.push(n);
    return n;
  }
  disconnect() {
    this.outputs.length = 0;
  }
}

class FakeSource extends FakeNode {
  buffer: { duration: number } | null = null;
  loop = false;
  startAt = Number.NaN;
  stopAt = Number.POSITIVE_INFINITY;
  readonly frequency = new FakeParam();
  type = '';
  start(t = 0) {
    this.startAt = t;
  }
  stop(t = 0) {
    this.stopAt = t;
  }
}

/** Just enough of an audio context to build the sound's graph and inspect it. */
class FakeContext {
  readonly sampleRate = 22050;
  currentTime = 0;
  state = 'running';
  readonly destination = new FakeNode();
  readonly sources: FakeSource[] = [];
  readonly params: FakeParam[] = [];
  private param() {
    const p = new FakeParam();
    this.params.push(p);
    return p;
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { length, duration: length / sampleRate, getChannelData: (c: number) => data[c] };
  }
  createBufferSource() {
    const s = new FakeSource();
    this.sources.push(s);
    return s;
  }
  createOscillator() {
    return this.createBufferSource();
  }
  createGain() {
    return Object.assign(new FakeNode(), { gain: this.param() });
  }
  createBiquadFilter() {
    return Object.assign(new FakeNode(), {
      type: '',
      frequency: this.param(),
      Q: this.param(),
    });
  }
  createDynamicsCompressor() {
    return Object.assign(new FakeNode(), {
      threshold: this.param(),
      knee: this.param(),
      ratio: this.param(),
      attack: this.param(),
      release: this.param(),
    });
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

function schedule(seed: number, startAt = 2) {
  const ctx = new FakeContext();
  const out = new FakeNode();
  const handle = scheduleBurnSound(
    ctx as unknown as BaseAudioContext,
    out as unknown as AudioNode,
    startAt,
    seeded(seed),
  );
  return { ctx, handle, startAt };
}

function gaps(pops: Pop[]): number[] {
  return pops.slice(1).map((p, i) => p.time - pops[i].time);
}

function variation(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return sd / mean;
}

describe('flame and ember intensity', () => {
  it('is silent before the paper catches, strongest mid-burn and gone by the end', () => {
    expect(flameIntensity(0.3)).toBe(0);
    expect(flameIntensity(4)).toBeGreaterThan(0.9);
    expect(flameIntensity(1)).toBeLessThan(flameIntensity(4));
    expect(flameIntensity(8.5)).toBe(0);
    expect(emberIntensity(2)).toBe(0);
    expect(emberIntensity(7)).toBeGreaterThan(0.5);
    expect(emberIntensity(8.9)).toBe(0);
  });
});

describe('planCrackles', () => {
  it('gives the same pops for the same seed and different pops for another', () => {
    expect(planCrackles(seeded(4))).toEqual(planCrackles(seeded(4)));
    expect(planCrackles(seeded(5))).not.toEqual(planCrackles(seeded(4)));
  });

  it('keeps the number of pops modest and within the sound', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const pops = planCrackles(seeded(seed));
      expect(pops.length).toBeGreaterThan(100);
      expect(pops.length).toBeLessThanOrEqual(MAX_POPS);
      for (const p of pops) {
        expect(p.time).toBeGreaterThanOrEqual(0.6);
        expect(p.time).toBeLessThan(9);
        expect(Math.abs(p.pan)).toBeLessThanOrEqual(0.75);
      }
    }
  });

  it('bunches pops together more than evenly random timing would', () => {
    // Evenly random (Poisson) timing gives a variation of about 1 in the gaps between pops.
    const values = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      variation(gaps(planCrackles(seeded(seed)))),
    );
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    expect(average).toBeGreaterThan(1.3);
  });

  it('is mostly tiny ticks with a few much louder snaps', () => {
    const pops = planCrackles(seeded(11));
    const gains = pops.map((p) => p.gain).sort((a, b) => a - b);
    const median = gains[Math.floor(gains.length / 2)];
    const loudest = gains.slice(Math.floor(gains.length * 0.95));
    const loudAverage = loudest.reduce((a, b) => a + b, 0) / loudest.length;
    expect(loudAverage / median).toBeGreaterThan(4);
    expect(pops.filter((p) => p.kind === 0).length).toBeGreaterThan(pops.length / 2);
  });
});

describe('scheduleBurnSound', () => {
  it('ends after it starts, and every part plays inside that time', () => {
    const { ctx, handle, startAt } = schedule(1);
    expect(handle.endAt).toBeGreaterThan(startAt + 8);
    expect(ctx.sources.length).toBeGreaterThan(3);
    // A small graph, so it is light on phones: the crackles share one buffer.
    expect(ctx.sources.length).toBeLessThan(15);
    for (const s of ctx.sources) {
      expect(s.startAt).toBeGreaterThanOrEqual(startAt - 0.1);
      expect(s.stopAt).toBeLessThanOrEqual(handle.endAt);
    }
  });

  it('only schedules safe values: finite, and never a ramp to zero that would throw', () => {
    const { ctx } = schedule(2);
    for (const p of ctx.params) {
      for (const [kind, value] of p.events) {
        if (value instanceof Float32Array) {
          expect(value.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
        } else {
          expect(Number.isFinite(value)).toBe(true);
          if (kind === 'exp') expect(value).toBeGreaterThan(0);
        }
      }
    }
  });

  it('fades every volume curve back to silence', () => {
    const { ctx } = schedule(3);
    const curves = ctx.params.flatMap((p) =>
      p.events.filter((e) => e[0] === 'curve').map((e) => e[1] as Float32Array),
    );
    expect(curves.length).toBeGreaterThan(0);
    for (const c of curves) {
      // Volume curves end on zero; filter curves end on a resting frequency.
      if (c[0] === 0) expect(c[c.length - 1]).toBeLessThan(1e-3);
    }
  });

  it('can be stopped early', () => {
    const { ctx, handle } = schedule(4);
    handle.stop(3);
    for (const s of ctx.sources) expect(s.stopAt).toBe(3);
  });

  it('builds a master chain that ends at the destination', () => {
    const ctx = new FakeContext();
    const input = createMasterChain(
      ctx as unknown as BaseAudioContext,
      ctx.destination as unknown as AudioNode,
    ) as unknown as FakeNode;
    let node = input;
    let hops = 0;
    while (node.outputs.length && hops < 10) {
      node = node.outputs[0];
      hops++;
    }
    expect(node).toBe(ctx.destination);
  });
});

describe('BurnSound', () => {
  const scope = globalThis as { AudioContext?: unknown };
  afterEach(() => {
    delete scope.AudioContext;
  });

  it('does nothing, without errors, where the browser has no Web Audio', () => {
    delete scope.AudioContext;
    const sound = new BurnSound();
    expect(() => {
      sound.prime();
      sound.play();
      sound.stop();
      sound.dispose();
    }).not.toThrow();
  });

  it('plays once primed, and stays silent while muted', () => {
    const made: FakeContext[] = [];
    scope.AudioContext = class extends FakeContext {
      constructor() {
        super();
        made.push(this);
      }
    };
    const sound = new BurnSound();
    sound.muted = true;
    sound.prime();
    sound.play();
    expect(made.length).toBe(0);

    sound.muted = false;
    sound.prime();
    const before = made[0].sources.length;
    sound.play();
    expect(made[0].sources.length).toBeGreaterThan(before + 3);
    sound.muted = true;
    // Muting part way through stops every part of the sound shortly after.
    const latest = made[0].sources.slice(before);
    expect(latest.every((s) => s.stopAt < 1)).toBe(true);
    sound.dispose();
  });
});
