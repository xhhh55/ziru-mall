// مسرح القطعة: مجسم حقيقي يدور گدام الكلمة، وظله ينزل على الحايط والأرض.
// الكلمة نفسها نص بالصفحة، والمسرح شفاف فوگها، فالظل يطيح على الحروف
import {
  Box3,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  SpotLight,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { still } from './base';
import { free, glow } from './gl';

export interface Act {
  key: string;
  /** ملف المجسم، أو صور الكاشي إذا المادة لوح */
  url: string | null;
  tiles: string[];
  at: 'hang' | 'wall' | 'floor';
  /** زاوية البداية بالراديان */
  yaw: number;
  lamp: boolean;
}
/** نقطة على القطعة بمكانها على الشاشة */
export interface Dot {
  x: number;
  y: number;
  on: boolean;
}
export interface Frame {
  dots: Dot[];
  /** أعلى وأوطأ القطعة وحافتها، لخط الارتفاع */
  top: number;
  foot: number;
  side: number;
  calm: boolean;
}
interface Piece {
  root: Group;
  spin: Group;
  base: number;
  sway: number;
  pins: ({ p: Vector3; n: Vector3 } | null)[];
  w: number;
  h: number;
  z: number;
  at: Act['at'];
  flat: boolean;
  light: PointLight | null;
}

const DIST = 9;
/** ارتفاع المسرح بالوحدات، والأرض على هذا البعد من تحت */
const H = 4.2;
const FOOT = 0.86;
const LEAVE = 620;
const ENTER = 1150;
const out3 = (t: number): number => 1 - (1 - t) ** 3;
const in3 = (t: number): number => t ** 3;

export class Stage {
  private gl: WebGLRenderer;
  private sc = new Scene();
  private cam = new PerspectiveCamera();
  private key: SpotLight;
  private env: Texture;
  private rims: DirectionalLight[] = [];
  private bag = new Map<string, Promise<Piece>>();
  private now: Piece | null = null;
  private old: Piece | null = null;
  private t0 = 0;
  private dir = 1;
  private yaw = 0;
  private push = 0;
  private held = false;
  private clock = 0;
  private last = 0;
  private raf = 0;
  private run = false;
  private dead = false;
  private W = 6;
  private want = '';
  private slow = 0;
  private dpr = Math.min(2, devicePixelRatio);
  private ro: ResizeObserver;

  constructor(
    private host: HTMLElement,
    private each: (f: Frame) => void,
  ) {
    const gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.gl = gl;
    gl.setClearColor(0, 0);
    gl.toneMapping = NeutralToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.domElement.setAttribute('aria-hidden', 'true');
    host.prepend(gl.domElement);
    const pm = new PMREMGenerator(gl);
    this.env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
    this.sc.environment = this.env;
    const dark = new ShadowMaterial({ opacity: 0.5 });
    const wall = new Mesh(new PlaneGeometry(30, 14), dark);
    wall.position.y = 7;
    const floor = new Mesh(new PlaneGeometry(30, 14), dark);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 7;
    wall.receiveShadow = floor.receiveShadow = true;
    const key = new SpotLight(0xfff0da, 4.2, 0, 0.62, 0.5, 0);
    key.position.set(-4.6, 6.4, 7.4);
    key.target.position.set(0.2, 1.3, 0.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 3;
    key.shadow.camera.far = 18;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 5;
    this.key = key;
    for (const [x, c, i] of [
      [-6, 0xfff3e0, 1.5],
      [6, 0xffffff, 2.2],
    ] as const) {
      const r = new DirectionalLight(c, i);
      r.position.set(x, 3.4, -2.4);
      this.rims.push(r);
      this.sc.add(r);
    }
    this.sc.add(wall, floor, key, key.target, new HemisphereLight(0xffffff, 0x2a2622, 0.35));
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(host);
    this.size();
  }

  private size(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(w, h, false);
    /* الشريط اللي تحت فوگ المسرح، والظل يكمل وراه بلا قطع */
    const under = parseFloat(getComputedStyle(this.host).getPropertyValue('--under')) || 0;
    const unit = H / (h - under);
    const low = FOOT + under * unit;
    this.W = w * unit;
    const n = 0.5;
    const k = n / DIST;
    const eye = 1.75;
    this.cam.position.set(0, eye, DIST);
    this.cam.projectionMatrix.makePerspective((-this.W / 2) * k, (this.W / 2) * k, (H - FOOT - eye) * k, (-low - eye) * k, n, 40, this.cam.coordinateSystem);
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.cam.updateMatrixWorld();
    for (const p of [this.now, this.old]) if (p) this.fit(p);
    if (!this.run) this.draw(performance.now());
  }
  /** القطعة تاخذ مكانها حسب عرض الشاشة */
  private fit(p: Piece): void {
    const long = p.w / p.h > 1.6;
    const share = this.W < H ? (long ? 0.8 : 0.6) : long ? (p.at === 'wall' ? 0.32 : 0.39) : 0.3;
    /* الكلمة فوگ والقطعة جواها، تغطي طرفها بس وتبقى تنقرا. المعلگة سلسلتها تمر من الكلمة */
    const k = Math.min(1.25, (this.W * share) / p.w, (p.at === 'hang' ? 2.75 : p.flat ? 1.72 : 2) / p.h);
    p.root.scale.setScalar(k);
    p.root.position.y = p.at === 'floor' ? 0 : p.at === 'hang' ? 0.3 : 0.9 - (p.h * k) / 2;
  }

  private tiles(urls: string[]): Group {
    /* الكاشي ألواح توگف مثل صفحات الكتاب، وكل لوح بخامته */
    const g = new Group();
    const load = new TextureLoader();
    urls.forEach((u, i) => {
      const t = load.load(u, () => this.poke());
      t.colorSpace = SRGBColorSpace;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 8;
      const face = new MeshStandardMaterial({ map: t, roughness: 0.16, metalness: 0 });
      const edge = new MeshStandardMaterial({ color: new Color('#d8cfc0'), roughness: 0.6 });
      const m = new Mesh(new BoxGeometry(1.5, 1.5, 0.035), [edge, edge, edge, edge, face, face]);
      m.position.set(0.75, 0.75, 0);
      const h = new Group();
      h.add(m);
      h.position.x = -0.75;
      h.rotation.y = i * 0.42;
      g.add(h);
    });
    return g;
  }
  private build(m: Object3D, a: Act): Piece {
    const root = new Group();
    const spin = new Group();
    root.add(spin);
    const b = new Box3().setFromObject(m);
    const d = b.getSize(new Vector3());
    const c = b.getCenter(new Vector3());
    const flat = a.at === 'wall' || a.tiles.length > 0;
    const bw = d.x * Math.abs(Math.cos(a.yaw)) + d.z * Math.abs(Math.sin(a.yaw));
    const s = Math.min(3.1 / bw, (a.at === 'floor' ? 2.45 : 2.2) / d.y);
    m.scale.multiplyScalar(s);
    m.position.sub(c).multiplyScalar(s);
    m.position.y += (d.y * s) / 2;
    spin.add(m);
    const h = d.y * s;
    const z = a.at === 'floor' ? Math.max(0.9, Math.min(1.7, (Math.hypot(d.x, d.z) * s) / 2 + 0.25)) : 1;
    let light: PointLight | null = null;
    if (a.at === 'hang') {
      const cord = new Mesh(new CylinderGeometry(0.009, 0.009, 4, 8), new MeshStandardMaterial({ color: 0x171310, roughness: 0.5 }));
      cord.position.y = h + 2;
      spin.add(cord);
    }
    if (a.lamp) {
      light = new PointLight(0xffc98a, 7, 0, 1.5);
      light.position.set(0, h * 0.55, 0.9);
      root.add(light);
    }
    m.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      if (a.lamp) for (const q of [o.material].flat() as Material[]) glow(q);
    });
    root.visible = false;
    root.position.set(0, 0, z);
    this.sc.add(root);
    const p: Piece = { root, spin, base: a.yaw, sway: flat ? 0.5 : 0.62, pins: [], w: Math.max(bw * s, 0.6), h, z, at: a.at, flat, light };
    this.fit(p);
    spin.rotation.y = a.yaw;
    root.updateMatrixWorld(true);
    this.pin(p, m);
    return p;
  }
  /** ثلاث نقاط على وجه القطعة: فوگ يسار، بالنص يمين، وتحت يسار */
  private pin(p: Piece, m: Object3D): void {
    const ray = new Raycaster();
    const v = new Vector3();
    const s = p.root.scale.x;
    for (const [u, k] of [
      [-0.3, 0.8],
      [0.3, 0.55],
      [-0.22, 0.2],
    ] as const) {
      /* القطع الرفيعة مثل الثريا: ندوّر حوالين المكان المطلوب لحد ما نلكى سطح */
      let found = false;
      for (let i = 0; i < 110 && !found; i += 1) {
        const e = 0.045 * Math.sqrt(i);
        const a = i * 2.4;
        v.set(p.root.position.x + (u + Math.cos(a) * e) * p.w * s, p.root.position.y + (k + Math.sin(a) * e) * p.h * s, p.root.position.z).project(this.cam);
        ray.setFromCamera(new Vector2(v.x, v.y), this.cam);
        const hit = ray.intersectObject(m, true)[0];
        if (!hit?.face) continue;
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (n.dot(ray.ray.direction) > 0) n.negate();
        p.pins.push({ p: p.spin.worldToLocal(hit.point.clone()), n: p.spin.worldToLocal(hit.point.clone().add(n)).sub(p.spin.worldToLocal(hit.point.clone())).normalize() });
        found = true;
      }
      /* كل كلام يبقى مربوط بنقطته، حتى إذا وحدة ما انلگت */
      if (!found) p.pins.push(null);
    }
  }
  /** ينزّل القطعة بهدوء حتى تكون جاهزة قبل دورها */
  ready(a: Act): Promise<Piece> {
    let p = this.bag.get(a.key);
    if (!p) {
      p = a.url ? new GLTFLoader().loadAsync(a.url).then((f) => this.build(f.scene, a)) : Promise.resolve().then(() => this.build(this.tiles(a.tiles), a));
      p.catch(() => this.bag.delete(a.key));
      this.bag.set(a.key, p);
    }
    return p;
  }
  /** قطعة جديدة تدخل وهي تدور، والقديمة تطلع من الجهة الثانية */
  async show(a: Act, dir: number): Promise<void> {
    this.want = a.key;
    const p = await this.ready(a);
    if (this.dead || this.want !== a.key || p === this.now) return;
    if (this.old && this.old !== p) this.old.root.visible = false;
    this.old = this.now;
    this.now = p;
    this.dir = dir;
    this.t0 = performance.now();
    this.clock = 0;
    this.push = 0;
    this.fit(p);
    this.key.intensity = a.lamp ? 1.5 : 4.2;
    this.sc.environmentIntensity = a.lamp ? 0.24 : 0.42;
    if (still()) this.t0 -= 9999;
    this.poke();
  }
  /** يلف القطعة بالسحب */
  turn(d: number): void {
    this.push += d;
    this.poke();
  }
  hold(v: boolean): void {
    this.held = v;
  }
  play(v: boolean): void {
    this.run = v && !still();
    this.last = 0;
    if (v) this.poke();
    else if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
  private poke(): void {
    if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.loop);
  }
  private loop = (t: number): void => {
    this.raf = 0;
    this.draw(t);
    if (this.run || t - this.t0 < LEAVE + ENTER + 200) this.poke();
  };
  private draw(t: number): void {
    if (this.dead) return;
    const dt = this.last ? Math.min(60, t - this.last) : 16;
    /* جهاز بطيء: ننزّل دقة الرسم درجة بدل ما يتقطع */
    if (this.last && this.run) {
      this.slow = t - this.last > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
      if (this.slow > 24 && this.dpr > 1) {
        this.dpr = Math.max(1, this.dpr - 0.5);
        this.slow = 0;
        this.size();
      }
    }
    this.last = t;
    if (!this.held) this.clock += dt;
    const far = this.W / 2 + 2.4;
    const el = t - this.t0;
    if (this.old) {
      const k = Math.min(1, el / LEAVE);
      const e = in3(k);
      this.old.root.position.x = e * far * this.dir;
      this.old.spin.rotation.y = this.yaw + e * 3.4 * this.dir;
      this.old.root.visible = k < 1;
      if (k >= 1) this.old = null;
    }
    let calm = false;
    const p = this.now;
    if (p) {
      const k = Math.max(0, Math.min(1, (el - LEAVE * 0.62) / ENTER));
      const e = out3(k);
      calm = k > 0.86;
      p.root.visible = k > 0;
      p.root.position.x = (e - 1) * far * this.dir;
      const live = p.base + Math.sin(this.clock / 2600) * p.sway * Math.min(1, this.clock / 3000) + this.push;
      p.spin.rotation.y = live + (e - 1) * 4.2 * this.dir;
      if (!this.old) this.yaw = p.spin.rotation.y;
      p.root.updateMatrixWorld(true);
      this.say(p, calm);
    }
    this.gl.render(this.sc, this.cam);
  }
  private say(p: Piece, calm: boolean): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const v = new Vector3();
    const n = new Vector3();
    const px = (q: Vector3): [number, number] => {
      q.project(this.cam);
      return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h];
    };
    const dots = p.pins.map((a) => {
      if (!a) return { x: 0, y: 0, on: false };
      v.copy(a.p);
      p.spin.localToWorld(v);
      n.copy(a.n).transformDirection(p.spin.matrixWorld);
      const on = n.dot(new Vector3().subVectors(this.cam.position, v).normalize()) > 0.08;
      const [x, y] = px(v);
      return { x, y, on };
    });
    const s = p.root.scale.x;
    const r = p.root.position;
    const top = px(v.set(r.x, r.y + p.h * s, r.z))[1];
    const foot = px(v.set(r.x, r.y, r.z))[1];
    const side = px(v.set(r.x + (p.w * s) / 2 + 0.16, r.y, r.z))[0];
    this.each({ dots, top, foot, side, calm });
  }
  end(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    free(this.sc);
    this.env.dispose();
    this.gl.dispose();
    this.gl.domElement.remove();
  }
}
