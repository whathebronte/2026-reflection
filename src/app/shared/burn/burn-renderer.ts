/**
 * Draws a sheet of paper with the player's words on it, then burns it away.
 *
 * How it looks real:
 * - Every pixel gets a "burn time" from its distance to where the flame starts, plus smooth
 *   random noise, so the burning edge creeps in an uneven, natural line.
 * - Ahead of the edge the paper browns from the heat, then chars black. The edge itself glows
 *   and flickers, and behind it a ragged grey ash fringe crumbles away.
 * - Flames (tongue-shaped, white-hot at the core), sparks, flakes of ash and smoke rise from
 *   the edge, and the fire throws a warm flickering light onto the dark screen around it.
 * - It starts slowly, like a flame taking hold, then speeds up.
 *
 * Nothing typed here is stored or sent anywhere; it only exists inside the canvas.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

type ParticleKind = 'flame' | 'spark' | 'ash' | 'smoke';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  spin: number;
  angle: number;
  seed: number;
}

import { FireShader } from './fire-shader';
import { NoteLayout } from './note-layout';

const PAPER = '#fbf6ec';
const INK = '#23305e';
const DURATION_MS = 6400;
/** Once the paper has burnt this far, the leftovers fade quickly and the burn ends. */
const PAPER_GONE = 0.85;
/** The longest the leftover sparks and ash may linger after the paper is gone, in milliseconds. */
const TAIL_MS = 450;
const MAX_PARTICLES = 340;

/** Smooth random texture, the same idea as clouds in a paint program. */
export function makeNoise(random: () => number = Math.random): (x: number, y: number) => number {
  const grid = new Float32Array(65536).map(() => random());
  const at = (x: number, y: number) => grid[((y & 255) << 8) | (x & 255)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const layer = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = smooth(x - xi);
    const yf = smooth(y - yi);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y) =>
    layer(x, y) * 0.55 +
    layer(x * 2.1 + 7, y * 2.1 + 3) * 0.3 +
    layer(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
}

/** How far the burning edge has travelled: slow while the flame takes hold, then faster. */
export function burnProgress(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return -0.06 + Math.pow(clamped, 1.55) * 1.22;
}

export class BurnRenderer {
  private frame = 0;

  /**
   * Burns the paper. `area` is the whole overlay the canvas covers and `paper` the sheet's
   * position inside it, both in CSS pixels. Resolves when the last spark has faded.
   */
  burn(
    canvas: HTMLCanvasElement,
    area: Box,
    paper: Box,
    note: NoteLayout,
    font: string,
    glCanvas?: HTMLCanvasElement,
  ): Promise<void> {
    this.cancel();
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve();

    const px = Math.round((paper.left - area.left) * scale);
    const py = Math.round((paper.top - area.top) * scale);
    const pw = Math.round(paper.width * scale);
    const ph = Math.round(paper.height * scale);
    const painted = this.paintPaper(pw, ph, scale, note, font);
    const source = painted.data;
    const ignite = { x: pw * (0.25 + Math.random() * 0.5), y: ph * 1.02 };
    const field = this.burnField(pw, ph, scale, ignite);
    const grain = new Float32Array(pw * ph).map(() => Math.random());

    const layer = document.createElement('canvas');
    layer.width = pw;
    layer.height = ph;
    const layerCtx = layer.getContext('2d');
    if (!layerCtx) return Promise.resolve();
    const image = layerCtx.createImageData(pw, ph);
    const out = image.data;
    const particles: Particle[] = [];
    const start = performance.now();
    const light = { x: px + ignite.x, y: py + ph, strength: 0 };

    try {
      navigator.vibrate?.(25);
    } catch {
      // Vibration is a nice extra; ignore phones that don't support it.
    }

    if (glCanvas) {
      glCanvas.width = canvas.width;
      glCanvas.height = canvas.height;
      const shader = new FireShader();
      if (shader.init(glCanvas)) {
        shader.load(painted.canvas, field, pw, ph);
        return this.burnWithShader(
          shader,
          glCanvas,
          canvas,
          ctx,
          field,
          { px, py, pw, ph },
          scale,
          light,
        );
      }
    }

    return new Promise((resolve) => {
      let goneAt = 0;
      const tick = (now: number) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / DURATION_MS);
        const front = burnProgress(t);
        const time = elapsed / 1000;
        if (!goneAt && front >= PAPER_GONE) goneAt = now;

        this.shadePaper(field, grain, source, out, front, time);
        layerCtx.putImageData(image, 0, 0);

        if (front < 1.06) this.spawn(particles, field, front, pw, px, py, scale, true);
        this.step(particles, scale, time, goneAt ? 5 : 1);
        this.trackLight(light, particles);

        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.drawFirelight(ctx, light, time, canvas.width, canvas.height, 0.26);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(layer, px, py);
        this.drawSmokeAndAsh(ctx, particles);
        this.drawFire(ctx, particles, time);
        this.drawFirelight(ctx, light, time, canvas.width, canvas.height, 0.1);

        if (goneAt && (particles.length === 0 || now - goneAt > TAIL_MS)) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          this.frame = 0;
          resolve();
          return;
        }
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  /** The WebGL version: paper and flames on the graphics chip, sparks/ash/smoke drawn on top. */
  private burnWithShader(
    shader: FireShader,
    glCanvas: HTMLCanvasElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    field: Float32Array,
    rect: { px: number; py: number; pw: number; ph: number },
    scale: number,
    light: { x: number; y: number; strength: number },
  ): Promise<void> {
    const particles: Particle[] = [];
    const start = performance.now();
    const paper = { x: rect.px, y: rect.py, w: rect.pw, h: rect.ph };
    return new Promise((resolve) => {
      let goneAt = 0;
      const tick = (now: number) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / DURATION_MS);
        const progress = burnProgress(t);
        const time = elapsed / 1000;
        if (!goneAt && progress >= PAPER_GONE) goneAt = now;
        const edge =
          progress < 1.06
            ? this.spawn(particles, field, progress, rect.pw, rect.px, rect.py, scale, false)
            : { x: 0, y: 0, hits: 0 };
        this.step(particles, scale, time, goneAt ? 5 : 1);
        light.strength += (Math.min(1, edge.hits / 18) - light.strength) * 0.08;
        if (edge.hits) {
          light.x += (edge.x - light.x) * 0.1;
          light.y += (edge.y - 40 * scale - light.y) * 0.1;
        }
        shader.draw(glCanvas, paper, scale, { progress, time, light });
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.drawSmokeAndAsh(ctx, particles);
        this.drawFire(ctx, particles, time);
        if (goneAt && (particles.length === 0 || now - goneAt > TAIL_MS)) {
          shader.clear();
          shader.dispose();
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          this.frame = 0;
          resolve();
          return;
        }
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  cancel(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private paintPaper(
    w: number,
    h: number,
    scale: number,
    note: NoteLayout,
    font: string,
  ): { canvas: HTMLCanvasElement; data: Uint8ClampedArray } {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const p = c.getContext('2d');
    if (!p) return { canvas: c, data: new Uint8ClampedArray(w * h * 4) };
    p.fillStyle = PAPER;
    p.fillRect(0, 0, w, h);
    p.fillStyle = INK;
    p.font = `${note.fontPx * scale}px ${font}`;
    p.textAlign = 'center';
    p.textBaseline = 'alphabetic';
    // Centre the block of lines on the paper, and each glyph vertically inside its line box,
    // the same way the browser lays out the typing box.
    const lh = note.lineHeightPx * scale;
    const m = p.measureText('Hxg');
    const ascent = m.fontBoundingBoxAscent ?? note.fontPx * scale * 0.8;
    const descent = m.fontBoundingBoxDescent ?? note.fontPx * scale * 0.2;
    const top = (h - lh * note.lines.length) / 2;
    note.lines.forEach((line, i) => {
      const baseline = top + i * lh + (lh - (ascent + descent)) / 2 + ascent;
      p.fillText(line, w / 2, baseline);
    });
    return { canvas: c, data: p.getImageData(0, 0, w, h).data };
  }

  /** 0 burns first, 1 burns last. */
  private burnField(
    w: number,
    h: number,
    scale: number,
    ignite: { x: number; y: number },
  ): Float32Array {
    const field = new Float32Array(w * h);
    const noise = makeNoise();
    const maxDist = Math.hypot(w, h);
    let min = Infinity;
    let max = -Infinity;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v =
          (Math.hypot(x - ignite.x, y - ignite.y) / maxDist) * 0.7 +
          noise(x / (34 * scale), y / (34 * scale)) * 0.36;
        field[y * w + x] = v;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    for (let i = 0; i < field.length; i++) field[i] = (field[i] - min) / (max - min);
    return field;
  }

  private shadePaper(
    field: Float32Array,
    grain: Float32Array,
    src: Uint8ClampedArray,
    out: Uint8ClampedArray,
    front: number,
    time: number,
  ): void {
    for (let i = 0, j = 0; i < field.length; i++, j += 4) {
      const e = field[i] - front;
      const g = grain[i];
      if (e < -0.045) {
        out[j + 3] = 0;
        continue;
      }
      let r = src[j];
      let gr = src[j + 1];
      let b = src[j + 2];
      let a = 255;
      if (e < -0.02) {
        // Ragged grey ash, crumbling away unevenly
        if (g > 0.5 + (e + 0.045) * 14) {
          out[j + 3] = 0;
          continue;
        }
        const k = (e + 0.045) / 0.025;
        r = 40 - 12 * g;
        gr = 35 - 10 * g;
        b = 31 - 9 * g;
        a = Math.round(230 * k);
      } else if (e < 0) {
        // Glowing ember edge, flickering pixel by pixel, with dark specks
        const k = (e + 0.02) / 0.02;
        const flicker = 0.72 + 0.28 * Math.sin(time * 11 + g * 40);
        if (g < 0.12) {
          r = 60;
          gr = 30;
          b = 18;
        } else {
          r = 255 * (0.85 + 0.15 * flicker);
          gr = (45 + 125 * k) * flicker;
          b = (8 + 32 * k * k) * flicker;
        }
      } else if (e < 0.05) {
        // Charred black band, with a red-hot rim right at the edge
        const k = Math.pow(1 - e / 0.05, 0.9);
        r += (20 - r) * k;
        gr += (12 - gr) * k;
        b += (8 - b) * k;
        if (e < 0.009) {
          const heat = (1 - e / 0.009) * (0.7 + 0.3 * Math.sin(time * 9 + g * 30));
          r += (255 - r) * heat * 0.8;
          gr += (120 - gr) * heat * 0.55;
          b += (30 - b) * heat * 0.3;
        }
      } else if (e < 0.17) {
        // Browning and scorching from the heat ahead of the flame
        const k = Math.pow((0.17 - e) / 0.12, 1.4) * 0.8;
        r += (150 - r) * k;
        gr += (96 - gr) * k;
        b += (48 - b) * k;
      }
      out[j] = r;
      out[j + 1] = gr;
      out[j + 2] = b;
      out[j + 3] = a;
    }
  }

  /**
   * Adds sparks, ash and smoke (and, without WebGL, flame sprites) along the burning edge.
   * Also returns roughly where the edge is and how long it is, to steer the firelight.
   */
  private spawn(
    list: Particle[],
    field: Float32Array,
    front: number,
    pw: number,
    px: number,
    py: number,
    s: number,
    withFlames: boolean,
  ): { x: number; y: number; hits: number } {
    let sx = 0;
    let sy = 0;
    let hits = 0;
    for (let n = 0; n < 900; n++) {
      const i = (Math.random() * field.length) | 0;
      const e = field[i] - front;
      if (e <= -0.02 || e >= 0.008) continue;
      const x = px + (i % pw);
      const y = py + ((i / pw) | 0);
      sx += x;
      sy += y;
      hits++;
      if (list.length >= MAX_PARTICLES || (!withFlames && Math.random() > 0.3)) continue;
      const roll = withFlames ? Math.random() : 0.74 + Math.random() * 0.26;
      const base = { x, y, age: 0, angle: Math.random() * Math.PI * 2, seed: Math.random() * 10 };
      const spread = (k: number) => (Math.random() - 0.5) * k * s;
      if (roll < 0.74) {
        list.push({
          ...base,
          kind: 'flame',
          vx: spread(0.4),
          vy: -(0.4 + Math.random() * 0.8) * s,
          life: 22 + Math.random() * 26,
          size: (6 + Math.random() * 11) * s,
          spin: 0,
        });
      } else if (roll < 0.86) {
        list.push({
          ...base,
          kind: 'spark',
          vx: spread(1.2),
          vy: -(1 + Math.random() * 2.2) * s,
          life: 50 + Math.random() * 70,
          size: (0.8 + Math.random() * 1.4) * s,
          spin: 0,
        });
      } else if (roll < 0.95) {
        list.push({
          ...base,
          kind: 'ash',
          vx: spread(0.6),
          vy: -(0.3 + Math.random() * 0.9) * s,
          life: 120 + Math.random() * 90,
          size: (2 + Math.random() * 4) * s,
          spin: (Math.random() - 0.5) * 0.12,
        });
      } else {
        list.push({
          ...base,
          kind: 'smoke',
          vx: spread(0.3),
          vy: -(0.35 + Math.random() * 0.5) * s,
          life: 140 + Math.random() * 80,
          size: (12 + Math.random() * 14) * s,
          spin: 0,
        });
      }
    }
    return hits ? { x: sx / hits, y: sy / hits, hits } : { x: 0, y: 0, hits: 0 };
  }

  private step(list: Particle[], s: number, time: number, speed = 1): void {
    const wind = Math.sin(time * 0.7) * 0.18 * s;
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.age += speed;
      q.angle += q.spin;
      if (q.kind === 'flame') {
        q.vy -= 0.01 * s;
        q.x += q.vx + Math.sin(q.age * 0.35 + q.seed) * 0.35 * s;
      } else if (q.kind === 'spark') {
        q.x += q.vx + Math.sin(q.age * 0.14 + q.seed) * 0.5 * s;
      } else if (q.kind === 'ash') {
        q.vy *= 0.994;
        q.x += q.vx + wind + Math.sin(q.age * 0.05 + q.seed) * 0.6 * s;
      } else {
        q.x += q.vx + wind;
      }
      q.y += q.vy;
      if (q.age > q.life) list.splice(i, 1);
    }
  }

  /** The firelight follows where the flames are and swells with how many there are. */
  private trackLight(
    light: { x: number; y: number; strength: number },
    list: readonly Particle[],
  ): void {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const q of list) {
      if (q.kind !== 'flame') continue;
      sx += q.x;
      sy += q.y;
      n++;
    }
    const target = Math.min(1, n / 120);
    light.strength += (target - light.strength) * 0.08;
    if (n) {
      light.x += (sx / n - light.x) * 0.1;
      light.y += (sy / n - light.y) * 0.1;
    }
  }

  private drawFirelight(
    ctx: CanvasRenderingContext2D,
    light: { x: number; y: number; strength: number },
    time: number,
    w: number,
    h: number,
    alpha: number,
  ): void {
    if (light.strength < 0.01) return;
    const flicker = 0.85 + 0.15 * Math.sin(time * 17) * Math.sin(time * 7.3);
    const radius = Math.max(w, h) * 0.75;
    const grad = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, radius);
    const a = alpha * light.strength * flicker;
    grad.addColorStop(0, `rgba(255,140,50,${a})`);
    grad.addColorStop(0.35, `rgba(220,80,20,${a * 0.45})`);
    grad.addColorStop(1, 'rgba(120,30,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private drawSmokeAndAsh(ctx: CanvasRenderingContext2D, list: readonly Particle[]): void {
    ctx.globalCompositeOperation = 'source-over';
    for (const q of list) {
      const f = q.age / q.life;
      if (q.kind === 'smoke') {
        const fadeIn = Math.min(1, f * 4);
        const r = q.size * (1 + f * 2.6);
        const a = 0.06 * (1 - f) * fadeIn;
        const grad = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        grad.addColorStop(0, `rgba(70,60,54,${a})`);
        grad.addColorStop(1, 'rgba(70,60,54,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (q.kind === 'ash') {
        // A curled flake of burnt paper, glowing at first, then grey
        const glow = Math.max(0, 1 - f * 3);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.angle);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(q.age * 0.08 + q.seed)));
        ctx.fillStyle = `rgba(${48 + 160 * glow},${42 + 50 * glow},${38},${0.85 * (1 - f * f)})`;
        ctx.beginPath();
        ctx.moveTo(-q.size, -q.size * 0.4);
        ctx.lineTo(q.size * 0.6, -q.size * 0.7);
        ctx.lineTo(q.size, q.size * 0.5);
        ctx.lineTo(-q.size * 0.4, q.size * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawFire(ctx: CanvasRenderingContext2D, list: readonly Particle[], time: number): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const q of list) {
      const f = q.age / q.life;
      if (q.kind === 'flame') {
        // Tongue of flame: grows quickly, then shrinks as it rises and cools
        const life = Math.sin(Math.PI * Math.min(1, f * 1.15));
        const r = q.size * (0.45 + 0.75 * life);
        const flicker = 0.8 + 0.2 * Math.sin(time * 20 + q.seed * 3);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.scale(0.75, 1.7);
        const grad = ctx.createRadialGradient(0, r * 0.25, 0, 0, 0, r);
        grad.addColorStop(0, `rgba(255,248,210,${0.9 * (1 - f) * flicker})`);
        grad.addColorStop(0.3, `rgba(255,190,70,${0.7 * (1 - f) * flicker})`);
        grad.addColorStop(0.65, `rgba(240,90,20,${0.4 * (1 - f)})`);
        grad.addColorStop(1, 'rgba(160,30,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (q.kind === 'spark') {
        const a = (1 - f) * (0.6 + 0.4 * Math.sin(q.age * 0.6 + q.seed));
        ctx.fillStyle = `rgba(255,${(170 + 60 * (1 - f)) | 0},80,${a})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
