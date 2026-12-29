'use client';
// القطعة نفسها مجسم بنفس مشهد الصورة: نفس الحايط ونفس شمس الشباك، وتندار بالسحب
import { useEffect, useRef, useState } from 'react';
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  PMREMGenerator,
  Scene,
  SpotLight,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
  Box3,
  Vector3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import walls from '@/data/walls.json';
import { asset, still } from '@/lib/base';
import { free, glow } from '@/lib/gl';
import { height, place } from '@/lib/catalog';
import type { Offer } from '@/lib/types';

const DIST = 9;
const paper = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void): CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) f(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
};
/** شمس داخلة من شباك: أربع زجاجات وحوافها ناعمة */
const pane = (): CanvasTexture =>
  paper(512, 512, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 512);
    g.filter = 'blur(5px)';
    g.fillStyle = '#fff';
    for (const [x, y] of [
      [92, 60],
      [264, 60],
      [92, 262],
      [264, 262],
    ] as const)
      g.fillRect(x, y, 156, 190);
  });
const blob = (): CanvasTexture =>
  paper(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,.55)');
    r.addColorStop(0.55, 'rgba(0,0,0,.28)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });

export default function Turn({ x, fail }: { x: Offer; fail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const turn = useRef<(d: number) => void>(() => undefined);
  const im = x.im!;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let gl: WebGLRenderer;
    /* جهاز بلا WebGL: الصورة تبقى، بلا خطأ */
    if (!document.createElement('canvas').getContext('webgl2')) {
      fail();
      return;
    }
    try {
      gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      fail();
      return;
    }
    let on = true;
    let raf = 0;
    const lamp = im in walls.night;
    const tint = new Color(walls.wall[im as keyof typeof walls.wall] ?? '#c3bbae');
    gl.setPixelRatio(Math.min(2, devicePixelRatio));
    gl.toneMapping = NeutralToneMapping;
    gl.toneMappingExposure = 1;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.domElement.setAttribute('aria-hidden', 'true');
    el.prepend(gl.domElement);

    const sc = new Scene();
    sc.background = tint;
    const pm = new PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
    sc.environment = env;
    sc.environmentIntensity = lamp ? 0.22 : 0.5;
    const plain = new MeshStandardMaterial({ color: tint, roughness: 0.94, envMapIntensity: 1 });
    const back = new Mesh(new PlaneGeometry(40, 24), plain);
    back.position.y = 11;
    back.receiveShadow = true;
    const base = new Mesh(new PlaneGeometry(40, 24), plain);
    base.rotation.x = -Math.PI / 2;
    base.position.z = 12;
    base.receiveShadow = true;
    sc.add(back, base, new HemisphereLight(0xffffff, tint, lamp ? 0.16 : 0.4));
    const sun = new SpotLight(0xfff1dc, lamp ? 0.55 : 2.9, 0, 0.27, 0, 0);
    sun.position.set(-5.2, 5.9, 6.2);
    sun.target.position.set(0.25, 1.35, 0);
    if (!lamp) sun.map = pane();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 3;
    sun.shadow.camera.far = 16;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    const fill = new DirectionalLight(0xffffff, lamp ? 0.2 : 0.5);
    fill.position.set(3, 4, 8);
    sc.add(sun, sun.target, fill);

    const cam = new PerspectiveCamera();
    const at = place(x);
    const piece = new Group();
    sc.add(piece);
    let yaw = 0;
    let to = 0;
    let eye = 1.95;
    let limit = Infinity;
    let cz = 1.36;
    const view = (): void => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      gl.setSize(w, h, false);
      const a = w / h;
      let H = 3 / a;
      let W = 3;
      if (H < 3.05) {
        H = 3.05;
        W = H * a;
      }
      const n = 0.5;
      const k = n / DIST;
      cam.position.set(0, eye, DIST);
      const mid = Math.min(cz, H / 2 - 0.42);
      cam.projectionMatrix.makePerspective((-W / 2) * k, (W / 2) * k, (mid + H / 2 - eye) * k, (mid - H / 2 - eye) * k, n, 40, cam.coordinateSystem);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    };
    const draw = (): void => {
      raf = 0;
      if (!on) return;
      yaw += (to - yaw) * 0.16;
      if (Math.abs(to - yaw) < 0.0008) yaw = to;
      piece.rotation.y = yaw;
      gl.render(sc, cam);
      if (yaw !== to) raf = requestAnimationFrame(draw);
    };
    const wake = (): void => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    turn.current = (d) => {
      to = Math.max(-limit, Math.min(limit, to + d));
      wake();
    };
    const ro = new ResizeObserver(() => {
      view();
      wake();
    });

    new GLTFLoader().load(
      asset(`img/m/${im}.glb`),
      (f) => {
        if (!on) return;
        const m = f.scene;
        const b = new Box3().setFromObject(m);
        const d = b.getSize(new Vector3());
        const c = b.getCenter(new Vector3());
        const rug = d.y < 0.06 * Math.max(d.x, d.z);
        const start = (walls.yaw[im as keyof typeof walls.yaw] ?? 0) * (Math.PI / 180);
        const bw = rug ? d.x : d.x * Math.cos(start) + d.z * Math.abs(Math.sin(start));
        const tall = rug ? d.z : d.y;
        const flat = at === 'wall' || rug || im === 'door' || im === 'window';
        const s = rug ? Math.min(2.2 / bw, 2.4 / tall) : at === 'wall' ? Math.min(1.75 / bw, 1.8 / tall) : at === 'hang' ? Math.min(1.9 / bw, 2.35 / tall) : Math.min(2.2 / bw, 2.25 / tall);
        m.scale.setScalar(s);
        m.position.set(-c.x * s, -b.min.y * s, -c.z * s);
        if (rug) {
          const r = new Group();
          r.add(m);
          m.position.y = 0;
          r.rotation.x = Math.PI / 2;
          piece.add(r);
          piece.position.set(0, 1.72, 0.05);
        } else {
          piece.add(m);
          const th = d.y * s;
          if (at === 'wall') piece.position.set(0, 2 - th / 2, (d.z * s) / 2 + 0.012);
          else if (at === 'hang') piece.position.set(0, 3.42 - th, 0.95);
          else if (flat) piece.position.set(0, im === 'door' ? 0 : 0.8, (d.z * s) / 2 + 0.01);
          else {
            piece.position.set(0, 0, Math.max(0.6, Math.min(1.5, (Math.hypot(d.x, d.z) * s) / 2 + 0.1)));
            cz = Math.min(1.36, Math.max(0.98, 0.72 + 0.38 * th));
            const sh = new Mesh(new PlaneGeometry(d.x * s * 1.35, d.z * s * 1.45), new MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false }));
            sh.rotation.x = -Math.PI / 2;
            sh.position.y = 0.004;
            piece.add(sh);
          }
        }
        if (flat) limit = 0.9;
        if (lamp) {
          const p = new PointLight(0xffc98a, 5, 0, 1.6);
          p.position.set(piece.position.x, piece.position.y + d.y * s * (at === 'hang' ? 0.35 : 0.8), piece.position.z + d.z * s * 0.5 + 0.25);
          sc.add(p);
        }
        m.traverse((o) => {
          if (o instanceof Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (lamp) for (const q of [o.material].flat() as Material[]) glow(q);
          }
        });
        yaw = flat ? 0 : start;
        to = yaw;
        view();
        gl.render(sc, cam);
        setReady(true);
        /* لفة تعريف وحدة، حتى يبيّن إنها تندار */
        if (!still()) turn.current(flat ? 0.45 : 0.9);
        ro.observe(el);
      },
      undefined,
      () => on && fail(),
    );

    let grab: { x: number; y: number } | null = null;
    const down = (e: PointerEvent): void => {
      grab = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent): void => {
      if (!grab) return;
      turn.current((e.clientX - grab.x) * 0.0095);
      if (e.pointerType === 'mouse') {
        eye = Math.max(0.5, Math.min(5, eye + (e.clientY - grab.y) * 0.012));
        view();
      }
      grab = { x: e.clientX, y: e.clientY };
    };
    const up = (): void => {
      grab = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      free(sc);
      sun.map?.dispose();
      env.dispose();
      gl.dispose();
      gl.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [im]);
  const h = height(x);
  return (
    <div className="live3" ref={box} data-ready={ready || undefined}>
      <input
        type="range"
        dir="ltr"
        className="vh"
        min={-180}
        max={180}
        step={15}
        defaultValue={0}
        aria-label={`دوّر ${x.n}`}
        onKeyDown={(e) => {
          const d = { ArrowRight: 0.26, ArrowLeft: -0.26, ArrowUp: 0.26, ArrowDown: -0.26 }[e.key];
          if (!d) return;
          e.preventDefault();
          turn.current(d);
        }}
      />
      <p role="status">{ready ? (h ? `اسحبها حتى تندار. ارتفاعها ${h} سم` : 'اسحبها حتى تندار') : 'ينزل المجسم…'}</p>
    </div>
  );
}
