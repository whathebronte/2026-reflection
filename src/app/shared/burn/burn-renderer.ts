/**
 * Draws a sheet of paper with the player's words on it, then burns it away.
 *
 * How it looks real: every pixel of the paper gets a "burn time" from its distance to the
 * point where the flame starts plus some random noise, so the edge creeps in an uneven line.
 * Just ahead of the edge the paper browns and chars, at the edge it glows, and behind it the
 * paper is gone. Flames, sparks and smoke are small particles spawned along that edge.
 *
 * Nothing typed here is stored or sent anywhere; it only exists inside the canvas.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Particle {
  kind: 'flame' | 'ember' | 'smoke';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  wobble: number;
}

const PAPER = '#fbf6ec';
const RULE = 'rgba(60,90,160,.18)';
const INK = '#23305e';
const DURATION_MS = 4800;
const MAX_PARTICLES = 280;

/** Splits text into lines that fit `maxWidth`, keeping the writer's own line breaks. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const attempt = line ? `${line} ${word}` : word;
      if (measure(attempt) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = attempt;
      }
    }
    lines.push(line);
  }
  return lines;
}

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
    text: string,
    font: string,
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
    const source = this.paintPaper(pw, ph, scale, text, font);
    const field = this.burnField(pw, ph, scale);

    const layer = document.createElement('canvas');
    layer.width = pw;
    layer.height = ph;
    const layerCtx = layer.getContext('2d');
    if (!layerCtx) return Promise.resolve();
    const image = layerCtx.createImageData(pw, ph);
    const out = image.data;
    const particles: Particle[] = [];
    const start = performance.now();

    return new Promise((resolve) => {
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        const front = -0.04 + Math.pow(t, 1.2) * 1.17;
        this.shadePaper(field, source, out, front);
        layerCtx.putImageData(image, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(layer, px, py);
        if (front < 1.03) this.spawn(particles, field, front, pw, px, py, scale);
        this.step(particles, scale);
        this.drawParticles(ctx, particles);
        if (t >= 1 && particles.length === 0) {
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
    text: string,
    font: string,
  ): Uint8ClampedArray {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const p = c.getContext('2d');
    if (!p) return new Uint8ClampedArray(w * h * 4);
    p.fillStyle = PAPER;
    p.fillRect(0, 0, w, h);
    p.fillStyle = RULE;
    for (let y = (6 + 31) * scale; y < h; y += 32 * scale)
      p.fillRect(0, Math.round(y), w, Math.max(1, Math.round(scale)));
    p.fillStyle = INK;
    p.font = `500 ${18 * scale}px ${font}`;
    wrapText(text, w - 36 * scale, (s) => p.measureText(s).width).forEach((line, i) =>
      p.fillText(line, 18 * scale, (6 + 22 + 32 * i) * scale),
    );
    return p.getImageData(0, 0, w, h).data;
  }

  /** 0 burns first, 1 burns last. The flame starts somewhere along the bottom edge. */
  private burnField(w: number, h: number, scale: number): Float32Array {
    const field = new Float32Array(w * h);
    const noise = makeNoise();
    const ix = w * (0.25 + Math.random() * 0.5);
    const iy = h * 1.03;
    const maxDist = Math.hypot(w, h);
    let min = Infinity;
    let max = -Infinity;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v =
          (Math.hypot(x - ix, y - iy) / maxDist) * 0.72 +
          noise(x / (38 * scale), y / (38 * scale)) * 0.34;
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
    src: Uint8ClampedArray,
    out: Uint8ClampedArray,
    front: number,
  ): void {
    for (let i = 0, j = 0; i < field.length; i++, j += 4) {
      const e = field[i] - front;
      if (e < -0.03) {
        out[j + 3] = 0;
        continue;
      }
      let r = src[j];
      let g = src[j + 1];
      let b = src[j + 2];
      let a = 255;
      if (e < 0) {
        // Glowing edge
        const k = (e + 0.03) / 0.03;
        r = 255;
        g = 70 + 150 * k;
        b = 10 + 60 * k * k;
        a = Math.round(255 * (0.25 + 0.75 * k));
      } else if (e < 0.05) {
        // Charred band, with a hot rim right at the edge
        const k = Math.pow(1 - e / 0.05, 1.3);
        r += (32 - r) * k;
        g += (20 - g) * k;
        b += (12 - b) * k;
        if (e < 0.01) {
          const heat = 1 - e / 0.01;
          r += (255 - r) * heat * 0.75;
          g += (120 - g) * heat * 0.55;
        }
      } else if (e < 0.11) {
        // Browning from the heat
        const k = ((0.11 - e) / 0.06) * 0.5;
        r += (150 - r) * k;
        g += (102 - g) * k;
        b += (58 - b) * k;
      }
      out[j] = r;
      out[j + 1] = g;
      out[j + 2] = b;
      out[j + 3] = a;
    }
  }

  private spawn(
    list: Particle[],
    field: Float32Array,
    front: number,
    pw: number,
    px: number,
    py: number,
    s: number,
  ): void {
    for (let n = 0; n < 700 && list.length < MAX_PARTICLES; n++) {
      const i = (Math.random() * field.length) | 0;
      const e = field[i] - front;
      if (e <= -0.012 || e >= 0.006) continue;
      const x = px + (i % pw);
      const y = py + ((i / pw) | 0);
      const roll = Math.random();
      const spread = (k: number) => (Math.random() - 0.5) * k * s;
      if (roll < 0.8) {
        list.push({
          kind: 'flame',
          x,
          y,
          vx: spread(0.5),
          vy: -(0.8 + Math.random() * 1.5) * s,
          age: 0,
          life: 26 + Math.random() * 26,
          size: (7 + Math.random() * 10) * s,
          wobble: 0,
        });
      } else if (roll < 0.95) {
        list.push({
          kind: 'ember',
          x,
          y,
          vx: spread(0.9),
          vy: -(0.7 + Math.random() * 1.7) * s,
          age: 0,
          life: 60 + Math.random() * 80,
          size: (1 + Math.random() * 1.5) * s,
          wobble: Math.random() * 6,
        });
      } else {
        list.push({
          kind: 'smoke',
          x,
          y,
          vx: spread(0.3),
          vy: -(0.4 + Math.random() * 0.6) * s,
          age: 0,
          life: 110 + Math.random() * 70,
          size: (10 + Math.random() * 12) * s,
          wobble: 0,
        });
      }
    }
  }

  private step(list: Particle[], s: number): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.age++;
      q.x += q.vx + (q.kind === 'ember' ? Math.sin(q.age * 0.12 + q.wobble) * 0.4 * s : 0);
      q.y += q.vy;
      if (q.kind === 'flame') q.vy -= 0.012 * s;
      if (q.age > q.life) list.splice(i, 1);
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, list: readonly Particle[]): void {
    ctx.globalCompositeOperation = 'source-over';
    for (const q of list) {
      if (q.kind !== 'smoke') continue;
      const f = q.age / q.life;
      ctx.fillStyle = `rgba(150,138,128,${0.09 * (1 - f)})`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (1 + f * 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const q of list) {
      const f = q.age / q.life;
      if (q.kind === 'flame') {
        const r = q.size * (1 - f * 0.7);
        const grad = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        grad.addColorStop(0, `rgba(255,236,170,${0.85 * (1 - f)})`);
        grad.addColorStop(0.45, `rgba(255,132,28,${0.5 * (1 - f)})`);
        grad.addColorStop(1, 'rgba(190,40,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (q.kind === 'ember') {
        ctx.fillStyle = `rgba(255,${(150 + Math.random() * 60) | 0},60,${1 - f})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
