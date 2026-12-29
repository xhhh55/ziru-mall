'use client';
// بالرئيسية: ثلاث سطور تنكتب بمكانها، وتكمل بصفحة التسعيرة
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ask } from '@/lib/engine';
import { MAX_LINES } from '@/lib/quotes';

const EX = ['كاشي مطفي 60×60', 'كاونتر كاشير', 'إنارة معلقة'];
export function QuickAsk({ t }: { t?: string }) {
  const router = useRouter();
  const [l, setL] = useState(['', '', '']);
  return (
    <section className="rfq" aria-labelledby="rq">
      <div>
        <h2 id="rq">{t || 'اكتب مشروعك، والمحلات تسعّره'}</h2>
        <p>بيت، كافيه، أو عيادة: اكتب المواد مرة وحدة. كل محل عنده بضاعتك يرسلك سعره، تشوفها جنب بعض، وتختار.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask({ lines: l.filter((x) => x.trim()).map((n) => ({ n, q: 1, u: 'قطعة' })) });
          router.push('/quote/?new=1');
        }}
      >
        <ol>
          {l.map((v, i) => (
            <li key={i} data-n={i + 1}>
              <input
                aria-label={`المادة ${i + 1}`}
                value={v}
                maxLength={70}
                autoComplete="off"
                placeholder={EX[i] ?? ''}
                onChange={(e) => {
                  const x = l.map((y, j) => (j === i ? e.target.value : y));
                  setL(x.at(-1) && x.length < Math.min(8, MAX_LINES) ? [...x, ''] : x);
                }}
              />
            </li>
          ))}
        </ol>
        <button className="btn y big">كمّل التسعيرة</button>
      </form>
    </section>
  );
}
