'use client';
// صفحة الهبوط: علامة زيرو باب حقيقي. ينفتح، وتمشي بين الغرف، وبعدها الدخول وإنشاء الحساب
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { asset, still } from '@/lib/base';
import { mall, wasInside } from '@/lib/engine';
import type { Gate as Scene } from '@/lib/gate';
import { gpu } from '@/lib/gpu';
import { Auth } from './Auth';
import { Mark, Word } from './Logo';

type Step = 'out' | 'walk' | 'in';
/** الجهاز اللي يوفّر بالنت أو يوقّف الحركة يشوف الصورة ويدخل مباشرة */
const lean = (): boolean => still() || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

export function Gate() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('out');
  const [live, setLive] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const known = useRef(false);

  useEffect(() => {
    known.current = wasInside();
    router.prefetch('/home/');
    if (lean() || !gpu()) return;
    let on = true;
    /* المشهد ينزل بعد ما تكمل الصفحة، ولحد هذاك الوقت صورته هي اللي تنشاف */
    const load = async (): Promise<void> => {
      const { Gate: G } = await import('@/lib/gate');
      if (!on || !host.current) return;
      const g = new G(host.current);
      try {
        await g.load();
      } catch {
        g.end();
        return;
      }
      if (!on) return g.end();
      scene.current = g;
      g.onSlow = () => {
        scene.current = null;
        g.end();
        setLive(false);
      };
      setLive(true);
    };
    const start = (): void => void load().catch(() => undefined);
    if (document.readyState === 'complete') start();
    else addEventListener('load', start, { once: true });

    const move = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return;
      scene.current?.look((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      const x = Math.abs(e.clientX / innerWidth - 0.5) * innerWidth;
      scene.current?.peek(x < innerHeight * 0.26 && e.clientY > innerHeight * 0.22);
    };
    /* الموبايل: السحب بالإصبع يحرّك النظرة */
    const drag = (e: TouchEvent): void => {
      const t = e.touches[0];
      if (t) scene.current?.look((t.clientX / innerWidth) * 2 - 1, 1 - (t.clientY / innerHeight) * 2);
      scene.current?.peek(!!t);
    };
    const hide = (): void => scene.current?.pause(document.hidden);
    addEventListener('pointermove', move);
    addEventListener('touchmove', drag, { passive: true });
    addEventListener('touchend', drag, { passive: true });
    document.addEventListener('visibilitychange', hide);
    return () => {
      on = false;
      removeEventListener('load', start);
      removeEventListener('pointermove', move);
      removeEventListener('touchmove', drag);
      removeEventListener('touchend', drag);
      document.removeEventListener('visibilitychange', hide);
      scene.current?.end();
      scene.current = null;
    };
  }, [router]);
  /* الموبايل بلا ماوس: النظرة تتحرك وحدها بهدوء */
  useEffect(() => {
    if (!live || step !== 'out' || !matchMedia('(hover: none)').matches) return;
    const t0 = performance.now();
    const h = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      scene.current?.look(Math.sin(t / 2.6) * 0.8, Math.sin(t / 3.7) * 0.4);
      scene.current?.peek(Math.sin(t / 2.6 - 0.6) > 0.35);
    }, 120);
    return () => clearInterval(h);
  }, [live, step]);

  const home = (): void => router.push('/home/');
  const inside = (): void => {
    if (known.current || mall().acct?.name) home();
    else {
      setStep('in');
      scene.current?.pause(true);
    }
  };
  const enter = (): void => {
    const g = scene.current;
    if (!g) return inside();
    setStep('walk');
    /* إذا علگ الرسم لأي سبب، ندخل وما ننتظره */
    void Promise.race([g.enter(), new Promise((ok) => setTimeout(ok, 6500))]).then(inside);
  };
  /* المشهد الحي يبقى ورا الدخول. وإذا ما اشتغل، صورة نفس الغرفة تاخذ مكانه */
  const pic = step === 'in' && !live ? 'end' : 'gate';
  return (
    <main className="gate" data-step={step} data-live={live || undefined}>
      <h1 className="vh">ZIRU MALL</h1>
      <picture>
        <source media="(max-aspect-ratio: 4/5)" srcSet={asset(`img/gate/${pic}-t.webp`)} width={1080} height={2338} />
        <img
          src={asset(`img/gate/${pic}-w.webp`)}
          width={2400}
          height={1800}
          alt="حايط أبيض مضلّع مكتوب عليه ZIRU MALL، وبنصه باب مقوّس شكله علامة زيرو من گرانيت أسود، ووراه غرف من جوز ومرمر وطابوق"
          fetchPriority="high"
        />
      </picture>
      <div className="scene" ref={host} />
      {step === 'in' ? (
        <section className="inside" aria-label="الدخول وإنشاء الحساب">
          <div className="desk1">
            <header>
              <Mark />
              <Word />
            </header>
            <Auth guest done={home} />
          </div>
        </section>
      ) : (
        <div className="mat">
          <p>مواد بناء، تشطيب، وأثاث</p>
          {/* رابط حقيقي: إذا انضغط قبل ما يكمل السكربت بالنت الضعيف، يدخل للمول وما يضيع */}
          <a
            className="btn enter"
            href={asset('home/')}
            onClick={(e) => {
              e.preventDefault();
              enter();
            }}
            onFocus={() => scene.current?.peek(true)}
            onBlur={() => scene.current?.peek(false)}
          >
            ادخل المول
          </a>
          <p>محلات بغداد بمكان واحد</p>
        </div>
      )}
    </main>
  );
}
