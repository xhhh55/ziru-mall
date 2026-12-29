// بوابة المول: علامة زيرو نفسها باب من گرانيت أسود، ووراها غرف كل وحدة ملبّسة بمادة من مواد المحلات.
// الضوه محسوب مسبقاً ومحفوظ بالصور، فالجهاز بس يرسم سطوح بسيطة
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  GLSL3,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
  type Texture,
} from 'three';
import { asset } from './base';

/** جدران وأرضية كل غرفة، ومقاس اللوح بالمتر */
const ROOMS: { wall: string | null; floor: string | null; size: number; tint: string; gain: number; calm?: number }[] = [
  { wall: null, floor: null, size: 1, tint: '#ffec00', gain: 1.1, calm: 0.8 },
  { wall: 'walnut', floor: 'parq_herring', size: 2.1, tint: '#ffffff', gain: 3, calm: 0.4 },
  { wall: 'marble_carrara', floor: 'marble_carrara', size: 2.8, tint: '#ffffff', gain: 1.25 },
  { wall: 'marble_green', floor: 'marble_green', size: 2.8, tint: '#ffffff', gain: 2.9 },
  { wall: 'brick', floor: 'cotto', size: 1.7, tint: '#ffffff', gain: 1.7 },
  { wall: 'granite', floor: 'granite', size: 1.4, tint: '#ffffff', gain: 3.2 },
  { wall: null, floor: 'marble_mosul', size: 2.6, tint: '#f6f6f6', gain: 1, calm: 0.5 },
];
/** وين تنسحب كل قطعة من العلامة لما ينفتح الباب: أفقي، عمودي، وتأخيرها */
const SLIDE: [number, number, number][] = [
  [3.6, 2.9, 0.1],
  [-4.4, 0, 0],
  [4.4, 0, 0.05],
  [0, 2.7, 0.16],
  [-4.4, 0, 0.2],
];
const DEEP = 25.2;
const FAR = 11.2;
const EYE = 1.7;

interface Pack {
  m: { n: string; v: number; i: number; o: number }[];
  c: { r: number; y: number; x0: number; x1: number; z0: number; z1: number; uv: [number, number, number, number] }[];
}

const VERT = /* glsl */ `
out vec2 vUv; out vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = /* glsl */ `
precision highp float;
in vec2 vUv; in vec3 vW; out vec4 o;
uniform vec3 eye; uniform float flip;
vec3 tone(vec3 c){ // Khronos PBR Neutral
  float s = 0.76, d = 0.15; float x = min(c.r, min(c.g, c.b)); float f = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= f;
  float p = max(c.r, max(c.g, c.b)); if (p < s) return c;
  float k = 1.0 - s; float n = 1.0 - k * k / (p + k - s); c *= n / p; float g = 1.0 - 1.0 / (d * (p - n) + 1.0); return mix(c, vec3(n), g); }
vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 face(){ return normalize(cross(dFdx(vW), dFdy(vW))); }
`;
/** سطح ضوّه محفوظ: لون المادة مضروب بضوه الشمس المخبوز، والأرض تعكس */
const LIT = /* glsl */ `
uniform sampler2D light, wall, floor_; uniform vec3 tint; uniform float gain, size, hasW, hasF, wet, calm;
void main(){
  vec3 n = face(); float up = step(0.7, abs(n.y)) * step(abs(vW.y), 0.01);
  if (flip < 0.0 && up > 0.5) discard;
  vec3 l = texture(light, vUv).rgb; l = l * l * 4.0; l = mix(l, vec3(dot(l, vec3(0.3, 0.59, 0.11))), calm);
  vec2 q = abs(n.y) > 0.6 ? vW.xz : abs(n.x) > abs(n.z) ? vW.zy : vW.xy; q /= size;
  vec3 c = tint;
  if (up > 0.5) { if (hasF > 0.5) c = texture(floor_, q).rgb; } else if (hasW > 0.5) c = texture(wall, q).rgb;
  c = tone(c * l * gain); float a = 1.0;
  if (up > 0.5) { float f = 1.0 - abs(normalize(eye - vW).y); a = 1.0 - wet * (0.12 + 0.62 * f * f * f * f); }
  o = vec4(enc(c), a);
}`;
/** گرانيت أسود مصقول: يعكس السما والساحة، ووجهه يتغير ويا حركة الزائر */
const STONE = /* glsl */ `
uniform sampler2D wall; uniform float sun;
void main(){
  vec3 n = face(); vec3 v = normalize(eye - vW); if (dot(n, v) < 0.0) n = -n; vec3 r = reflect(-v, n);
  vec3 env = mix(vec3(0.92, 0.9, 0.87), vec3(0.84, 0.85, 0.86), smoothstep(-0.05, 0.1, r.y));
  env *= mix(1.0, 0.3, smoothstep(0.16, 0.02, abs(r.y - 0.05)));
  float f = 0.045 + 0.955 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 s = normalize(vec3(-0.6, 0.69, 0.4));
  vec3 c = texture(wall, vW.xy / 1.3).rgb * vec3(0.62, 0.56, 0.44) * (0.25 + sun * 2.4 * max(dot(n, s), 0.0));
  c += env * f * (0.75 + 0.35 * sun) + sun * 2.0 * pow(max(dot(r, s), 0.0), 90.0);
  o = vec4(enc(tone(c)), 1.0);
}`;
const CARD = /* glsl */ `
uniform sampler2D light;
void main(){ vec4 t = texture(light, vUv); if (t.a < 0.02) discard; o = t; }`;

export type View = 'w' | 't';
export const viewOf = (w: number, h: number): View => (w / h < 0.8 ? 't' : 'w');
const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp = (t: number): number => Math.max(0, Math.min(1, t));

export class Gate {
  private gl: WebGLRenderer;
  private sc = new Scene();
  private cam = new PerspectiveCamera();
  private view: View;
  private eye = { value: this.cam.position };
  private marks: { real: Mesh; twin: Mesh; i: number }[] = [];
  private sides: Record<View, Mesh[]> = { w: [], t: [] };
  private open = 0;
  private hope = 0;
  private px = 0;
  private py = 0;
  private tx = 0;
  private ty = 0;
  private go = 0;
  private trip = 0;
  private raf = 0;
  private last = 0;
  private dead = false;
  private run = true;
  private slow = 0;
  private crawl = 0;
  /** الجهاز ما يلحگ حتى بأقل دقة: نرجع للصورة وما نعلّگه */
  onSlow: (() => void) | null = null;
  private dpr = Math.min(2, devicePixelRatio);
  private ro: ResizeObserver;
  private then: (() => void) | null = null;

  constructor(private host: HTMLElement) {
    this.view = viewOf(host.clientWidth, host.clientHeight);
    const gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl = gl;
    gl.setClearColor(new Color('#c3d9ea'), 1);
    gl.outputColorSpace = SRGBColorSpace;
    gl.domElement.setAttribute('aria-hidden', 'true');
    this.ro = new ResizeObserver(() => this.size());
  }

  async load(): Promise<void> {
    const at = (f: string): string => asset(`img/gate/${f}`);
    const get = async (f: string): Promise<Response> => {
      const r = await fetch(at(f));
      if (!r.ok) throw new Error(f);
      return r;
    };
    const tl = new TextureLoader();
    const tex = async (url: string, tile: boolean): Promise<Texture> => {
      const t = await tl.loadAsync(url);
      t.colorSpace = tile ? SRGBColorSpace : NoColorSpace;
      if (tile) t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = tile ? 8 : 2;
      t.minFilter = tile ? LinearMipmapLinearFilter : LinearFilter;
      t.generateMipmaps = tile;
      return t;
    };
    const tiles = [...new Set(ROOMS.flatMap((r) => [r.wall, r.floor]).filter((x): x is string => !!x))];
    const v = this.view;
    const [pack, bin, cards, wall, band, floor, ...rest] = await Promise.all([
      get('gate.json').then((r) => r.json() as Promise<Pack>),
      get('gate.bin').then((r) => r.arrayBuffer()),
      tex(at('cards.webp'), false),
      tex(at(`wall-${v}.webp`), false),
      tex(at('band.webp'), false),
      tex(at('floor.webp'), false),
      ...ROOMS.map((_, i) => tex(at(`room${i}.webp`), false)),
      ...tiles.map((k) => tex(asset(`img/x/${k}.webp`), true)),
    ]);
    if (this.dead) return;
    cards.minFilter = LinearMipmapLinearFilter;
    cards.generateMipmaps = true;
    const light = rest.slice(0, ROOMS.length);
    const tile = (k: string | null): Texture | null => (k ? (rest[ROOMS.length + tiles.indexOf(k)] ?? null) : null);
    const geo = (n: string): BufferGeometry | null => {
      const m = pack.m.find((x) => x.n === n);
      if (!m) return null;
      const g = new BufferGeometry();
      const raw = new Int16Array(bin, m.o, m.v * 6);
      const pos = new Float32Array(m.v * 3);
      const uv = new Float32Array(m.v * 2);
      for (let i = 0; i < m.v; i += 1) {
        /* من محاور الرندر لمحاور المتصفح: العمق يصير سالب */
        pos[i * 3] = raw[i * 6]! * 0.002;
        pos[i * 3 + 1] = raw[i * 6 + 2]! * 0.002;
        pos[i * 3 + 2] = -raw[i * 6 + 1]! * 0.002;
        uv[i * 2] = (raw[i * 6 + 3]! & 0xffff) / 65535;
        uv[i * 2 + 1] = (raw[i * 6 + 4]! & 0xffff) / 65535;
      }
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      const o = m.o + m.v * 12;
      g.setIndex(new BufferAttribute(m.v > 65535 ? new Uint32Array(bin.slice(o, o + m.i * 4)) : new Uint16Array(bin, o, m.i), 1));
      return g;
    };
    const real = new Group();
    const twin = new Group();
    twin.scale.y = -1;
    this.sc.add(twin, real);
    const put = (g: BufferGeometry | null, frag: string, u: Record<string, unknown>, order: number, clear = false, mirror = true): [Mesh, Mesh] | null => {
      if (!g) return null;
      const mat = (flip: number): ShaderMaterial =>
        new ShaderMaterial({
          glslVersion: GLSL3,
          vertexShader: VERT,
          fragmentShader: HEAD + frag,
          uniforms: { eye: this.eye, flip: { value: flip }, ...Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])) },
          side: DoubleSide,
          transparent: true,
          depthWrite: !clear,
        });
      const a = new Mesh(g, mat(1));
      const b = new Mesh(g, mat(-1));
      a.renderOrder = order + 100;
      b.renderOrder = order;
      a.frustumCulled = b.frustumCulled = false;
      real.add(a);
      if (mirror) twin.add(b);
      return [a, b];
    };
    const lit = (
      n: string,
      map: Texture,
      o: Partial<{ wall: Texture | null; floor: Texture | null; size: number; tint: string; gain: number; wet: number; calm: number }>,
      order: number,
    ): [Mesh, Mesh] | null =>
      put(
        geo(n),
        LIT,
        {
          light: map,
          wall: o.wall ?? null,
          floor_: o.floor ?? null,
          hasW: o.wall ? 1 : 0,
          hasF: o.floor ? 1 : 0,
          size: o.size ?? 1,
          tint: new Color(o.tint ?? '#fff'),
          gain: o.gain ?? 1,
          wet: o.wet ?? 0.9,
          calm: o.calm ?? 0,
        },
        order,
      );
    ROOMS.forEach((r, i) => lit(`room${i}`, light[i]!, { ...r, wall: tile(r.wall), floor: tile(r.floor) }, 20 - i));
    lit('floor', floor, { tint: '#e6e6e6', gain: 0.62, wet: 0.8, calm: 0.7 }, 30);
    lit('band', band, { tint: '#f5f5f5', gain: 0.8, calm: 0.65 }, 31);
    const w = lit(`wall-${v}`, wall, { tint: '#f5f5f5', gain: 0.8, calm: 0.65 }, 32);
    const gr = tile('granite');
    const name = put(geo(`word-${v}`), STONE, { wall: gr, sun: 1 }, 34);
    this.sides[v] = [...(w ?? []), ...(name ?? [])];
    SLIDE.forEach((_, i) => {
      const m = put(geo(`mark${i}`), STONE, { wall: gr, sun: 0.12 }, 33);
      if (m) this.marks.push({ real: m[0], twin: m[1], i });
    });
    [...pack.c]
      .sort((a, b) => b.y - a.y)
      .forEach((c, i) => {
        const g = new BufferGeometry();
        const z = -c.y;
        g.setAttribute('position', new BufferAttribute(new Float32Array([c.x0, c.z0, z, c.x1, c.z0, z, c.x1, c.z1, z, c.x0, c.z1, z]), 3));
        const [a, b, d, e] = c.uv;
        g.setAttribute('uv', new BufferAttribute(new Float32Array([a, b, d, b, d, e, a, e]), 2));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        put(g, CARD, { light: cards }, 40 + i, true);
      });
    this.host.prepend(this.gl.domElement);
    this.ro.observe(this.host);
    this.size();
    this.gl.compile(this.sc, this.cam);
    this.frame(performance.now());
    this.wake();
  }

  private size(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(w, h, false);
    this.aim();
    this.gl.render(this.sc, this.cam);
  }
  /** الحايط يبقى بمكانه، والممر اللي وراه يتحرك ويا الماوس مثل ما تباوع من شباك */
  private aim(): void {
    const a = this.host.clientWidth / Math.max(1, this.host.clientHeight);
    let W: number;
    let H: number;
    let low: number;
    if (this.view === 'w') {
      W = 17.3;
      H = W / a;
      if (H < 8.4) {
        H = 8.4;
        W = H * a;
      }
      low = -0.185 * Math.min(H, 9.8);
    } else {
      W = Math.max(5.5, 9.8 * a);
      H = W / a;
      low = -0.2 * H;
    }
    const t = this.trip;
    const z = FAR + (-DEEP - FAR) * t;
    const px = this.px * 0.9 * (1 - t);
    const py = EYE + this.py * 0.35 * (1 - t);
    const k = smooth(clamp(t * 2.6));
    /* فتحة العين وهي توصل للغرفة الأخيرة */
    const fw = a > 1 ? 0.78 : 0.42;
    const fh = fw / a;
    const mix = (x: number, y: number): number => x + (y - x) * k;
    const l = mix((-W / 2 - px) / FAR, -fw);
    const r = mix((W / 2 - px) / FAR, fw);
    const b = mix((low - py) / FAR, -fh * 0.86);
    const u = mix((low + H - py) / FAR, fh * 1.14);
    const n = 0.05;
    this.cam.position.set(px, py, z);
    this.cam.projectionMatrix.makePerspective(l * n, r * n, u * n, b * n, n, 80, this.cam.coordinateSystem);
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
  }
  /** مكان الماوس أو ميلان الموبايل: من ناقص واحد لواحد */
  look(x: number, y: number): void {
    this.tx = clamp((x + 1) / 2) * 2 - 1;
    this.ty = clamp((y + 1) / 2) * 2 - 1;
    if (this.run) this.wake();
  }
  /** الباب ينفرج شوية لما الماوس يقرّب */
  peek(v: boolean): void {
    this.hope = v ? 0.15 : 0;
    if (this.run) this.wake();
  }
  enter(): Promise<void> {
    return new Promise((ok) => {
      this.then = ok;
      this.go = performance.now();
      this.wake();
    });
  }
  pause(v: boolean): void {
    this.run = !v;
    this.last = 0;
    if (!v) this.wake();
  }
  private wake(): void {
    if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.loop);
  }
  private loop = (t: number): void => {
    this.raf = 0;
    if (this.dead) return;
    this.frame(t);
    if (this.run && !this.still()) this.wake();
  };
  /** ماكو شي يتحرك: ما نرسم نفس الصورة مرة ثانية، والبطارية ترتاح */
  private still(): boolean {
    const rest = !this.go && Math.abs(this.px - this.tx) + Math.abs(this.py - this.ty) < 0.002 && Math.abs(this.open - this.hope) < 0.0008;
    if (rest) this.last = 0;
    return rest;
  }
  private quit(): void {
    const f = this.then;
    this.then = null;
    this.onSlow?.();
    f?.();
  }
  private frame(t: number): void {
    const gap = this.last ? t - this.last : 16;
    const dt = Math.min(50, gap);
    if (this.last) {
      this.slow = gap > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
      if (this.slow > 20 && this.dpr > 1) {
        this.dpr = Math.max(1, this.dpr - 0.5);
        this.slow = 0;
        this.size();
      }
      this.crawl = gap > 110 ? this.crawl + 1 : 0;
      if (this.crawl > 4) {
        this.crawl = 0;
        if (this.dpr > 1) {
          this.dpr = 1;
          this.size();
        } else return this.quit();
      }
    }
    this.last = t;
    const e = 1 - Math.exp(-dt / 260);
    this.px += (this.tx - this.px) * e;
    this.py += (this.ty - this.py) * e;
    this.open += (this.hope - this.open) * (1 - Math.exp(-dt / 320));
    let g = 0;
    if (this.go) {
      g = (t - this.go) / 1000;
      const k = clamp((g - 0.3) / 3.4);
      /* يبدأ بهدوء، يمشي بالغرف، ويوگف بهدوء */
      this.trip = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2;
      if (k >= 1 && this.then) {
        const f = this.then;
        this.then = null;
        f();
      }
    }
    for (const m of this.marks) {
      const [x, y, d] = SLIDE[m.i]!;
      const full = this.go ? smooth(clamp((g - d) / 1.15)) : 0;
      const s = Math.max(this.open, full);
      m.real.position.set(x * s, y * s, 0);
      m.twin.position.copy(m.real.position);
      m.real.visible = m.twin.visible = full < 1;
    }
    this.aim();
    this.gl.render(this.sc, this.cam);
  }
  end(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.sc.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      const m = o.material as ShaderMaterial;
      for (const u of Object.values(m.uniforms)) if (u.value && typeof u.value === 'object' && 'isTexture' in u.value) (u.value as Texture).dispose();
      m.dispose();
    });
    this.gl.dispose();
    this.gl.domElement.remove();
  }
}
