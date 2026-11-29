/**
 * The paper and its flames, drawn pixel by pixel on the phone's graphics chip (WebGL).
 *
 * Why this looks more real than drawing round flame sprites:
 * - Flames are layered noise ("fractal Brownian motion") that scrolls upward and is bent
 *   sideways by a second layer of noise ("domain warping"), so every tongue is a different,
 *   ever-changing shape instead of a repeated blob.
 * - Flame height comes from each pixel's distance to the burning edge, so fire hugs the edge,
 *   licks upward, and dies away once everything near it has burnt.
 * - Colour follows heat, like real fire: dark red at the tips, orange, yellow, then near white
 *   at the hottest part right on the edge.
 *
 * The burn pattern itself is computed once on the main thread and handed over as a texture,
 * so the sparks and ash drawn on top line up exactly with the burning edge.
 */

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform vec4 uPaper;
uniform float uScale;
uniform float uProgress;
uniform float uTime;
uniform vec3 uLight;
uniform sampler2D uPaperTex;
uniform sampler2D uFieldTex;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

float field(vec2 uv) {
  vec4 t = texture2D(uFieldTex, uv);
  return (t.r * 255.0 * 256.0 + t.g * 255.0) / 65535.0;
}

vec3 fireColor(float f) {
  return vec3(1.0, 0.2, 0.02) * smoothstep(0.0, 0.3, f)
       + vec3(0.0, 0.5, 0.1) * smoothstep(0.22, 0.65, f)
       + vec3(0.0, 0.28, 0.55) * smoothstep(0.58, 1.0, f);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 css = p / uScale;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;

  // Warm firelight spilling onto the dark screen
  float ld = length(p - uLight.xy) / (max(uRes.x, uRes.y) * 0.7);
  float glow = uLight.z * exp(-ld * ld * 3.0) * 0.3;
  rgb += vec3(1.0, 0.42, 0.12) * glow;
  alpha += glow;

  float pad = 32.0 * uScale;
  bool near = p.x > uPaper.x - pad && p.x < uPaper.x + uPaper.z + pad
           && p.y > uPaper.y - 110.0 * uScale && p.y < uPaper.y + uPaper.w + pad;
  if (near) {
    vec2 uv = (p - uPaper.xy) / uPaper.zw;
    vec2 uvc = clamp(uv, 0.0, 1.0);
    bool inside = uv.x == uvc.x && uv.y == uvc.y;
    float outside = length((uv - uvc) * uPaper.zw) / uScale;
    float e = field(uvc) - uProgress;
    float grain = hash(floor(css * 1.5));
    float flick = noise(css * 0.3 + vec2(0.0, uTime * 3.0));

    // The paper: heat-browned, charred, glowing at the edge, crumbling into ash
    if (inside && e > -0.045) {
      vec3 c = texture2D(uPaperTex, uv).rgb;
      float a = 1.0;
      if (e < -0.02) {
        float k = (e + 0.045) / 0.025;
        a = grain > 0.45 + k * 0.5 ? 0.0 : 0.9 * k;
        c = vec3(0.13, 0.11, 0.1) * (1.0 - 0.3 * grain);
      } else if (e < 0.0) {
        float k = (e + 0.02) / 0.02;
        float f = 0.6 + 0.4 * flick;
        c = mix(vec3(0.5, 0.06, 0.01), vec3(1.0, 0.55, 0.12), k * f);
        if (grain < 0.1) c = vec3(0.18, 0.08, 0.04);
      } else if (e < 0.05) {
        float k = pow(1.0 - e / 0.05, 0.9);
        c = mix(c, vec3(0.07, 0.045, 0.03), k);
        if (e < 0.01) c = mix(c, vec3(1.0, 0.4, 0.08), (1.0 - e / 0.01) * (0.55 + 0.35 * flick));
      } else if (e < 0.17) {
        float k = pow((0.17 - e) / 0.12, 1.4) * 0.8;
        c = mix(c, vec3(0.58, 0.37, 0.18), k);
      }
      rgb = rgb * (1.0 - a) + c * a;
      alpha = alpha * (1.0 - a) + a;
    }

    // The flames: upward-flowing, sideways-bent noise that hugs the burning edge
    float h = e + (inside ? 0.0 : outside * 0.005);
    // Flames rise above the sheet and fade softly past its sides, never below it
    float dx = max(0.0, max(uPaper.x - p.x, p.x - uPaper.x - uPaper.z)) / uScale;
    float dyBelow = max(0.0, p.y - uPaper.y - uPaper.w) / uScale;
    float dyAbove = max(0.0, uPaper.y - p.y) / uScale;
    float spill = (1.0 - smoothstep(0.0, 18.0, dx)) * (1.0 - smoothstep(0.0, 3.0, dyBelow))
      * (1.0 - smoothstep(10.0, 55.0, dyAbove));
    if (spill > 0.0 && e > -0.045 && h > -0.04 && h < 0.32) {
      vec2 q = css / vec2(22.0, 34.0);
      float w = fbm(q * 1.1 + vec2(0.0, uTime * 0.8));
      vec2 q2 = vec2(q.x + (w - 0.5) * 1.6, q.y + uTime * 1.9);
      float n = fbm(q2 * vec2(1.0, 0.5));
      float height = clamp(h / 0.26, 0.0, 1.0);
      float f = n * 1.9 - height * 1.3 - 0.28;
      f *= smoothstep(-0.04, 0.0, h) * spill;
      f = clamp(f, 0.0, 1.0);
      rgb += fireColor(f) * f * 1.15;
      alpha = max(alpha, f);
    }
  }

  rgb = min(rgb, vec3(1.0));
  alpha = clamp(max(alpha, max(rgb.r, max(rgb.g, rgb.b))), 0.0, 1.0);
  gl_FragColor = vec4(rgb, alpha);
}
`;

export interface FireFrame {
  progress: number;
  time: number;
  light: { x: number; y: number; strength: number };
}

export class FireShader {
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private textures: WebGLTexture[] = [];
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  /** Sets up WebGL. Returns false on phones or browsers that can't, so the caller can fall back. */
  init(canvas: HTMLCanvasElement): boolean {
    try {
      const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        alpha: true,
        antialias: false,
      });
      if (!gl) return false;
      const program = gl.createProgram();
      const vs = this.compile(gl, gl.VERTEX_SHADER, VERTEX);
      const fs = this.compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
      if (!program || !vs || !fs) return false;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      gl.useProgram(program);

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const loc = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      for (const name of [
        'uRes',
        'uPaper',
        'uScale',
        'uProgress',
        'uTime',
        'uLight',
        'uPaperTex',
        'uFieldTex',
      ]) {
        this.uniforms[name] = gl.getUniformLocation(program, name);
      }
      this.gl = gl;
      this.program = program;
      return true;
    } catch {
      return false;
    }
  }

  /** Hands over the written-on paper and the burn pattern (0 burns first, 1 burns last). */
  load(paper: HTMLCanvasElement, field: Float32Array, width: number, height: number): void {
    const gl = this.gl;
    if (!gl) return;
    // Split each burn value over two bytes so the edge stays smooth (no visible banding).
    const bytes = new Uint8Array(width * height * 4);
    for (let i = 0; i < field.length; i++) {
      const v = Math.round(Math.min(1, Math.max(0, field[i])) * 65535);
      bytes[i * 4] = v >> 8;
      bytes[i * 4 + 1] = v & 255;
      bytes[i * 4 + 3] = 255;
    }
    this.textures = [
      this.texture(0, gl.LINEAR, () =>
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper),
      ),
      this.texture(1, gl.NEAREST, () =>
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          bytes,
        ),
      ),
    ];
    gl.uniform1i(this.uniforms['uPaperTex'], 0);
    gl.uniform1i(this.uniforms['uFieldTex'], 1);
  }

  draw(
    canvas: HTMLCanvasElement,
    paper: { x: number; y: number; w: number; h: number },
    scale: number,
    frame: FireFrame,
  ): void {
    const gl = this.gl;
    if (!gl) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(this.uniforms['uRes'], canvas.width, canvas.height);
    gl.uniform4f(this.uniforms['uPaper'], paper.x, paper.y, paper.w, paper.h);
    gl.uniform1f(this.uniforms['uScale'], scale);
    gl.uniform1f(this.uniforms['uProgress'], frame.progress);
    gl.uniform1f(this.uniforms['uTime'], frame.time);
    gl.uniform3f(this.uniforms['uLight'], frame.light.x, frame.light.y, frame.light.strength);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  clear(): void {
    const gl = this.gl;
    if (!gl) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  dispose(): void {
    const gl = this.gl;
    if (!gl) return;
    for (const t of this.textures) gl.deleteTexture(t);
    if (this.program) gl.deleteProgram(this.program);
    this.textures = [];
    this.program = null;
  }

  private texture(unit: number, filter: number, upload: () => void): WebGLTexture {
    const gl = this.gl as WebGLRenderingContext;
    const tex = gl.createTexture() as WebGLTexture;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    upload();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Fire shader did not compile', gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  }
}
