'use client';
// كلمة السر الجديدة تطلع مرة وحدة، وتنرسل لصاحبها بواتساب
import { wa } from '~/lib/data';
import { useAct } from '~/lib/app';
import { Btn, copy, Sheet } from './kit';
import { Icon } from './Icon';

export interface NewPass {
  who: string;
  email: string;
  password: string;
  phone?: string;
}
const link = (): string => `${location.origin}${process.env.NEXT_PUBLIC_PANEL}/`;
export function Pass({ p, onClose }: { p: NewPass; onClose: () => void }) {
  const [, run] = useAct();
  const t = `لوحة ZIRU MALL\n${link()}\nالإيميل: ${p.email}\nكلمة السر: ${p.password}\nأول ما تدخل غيّر كلمة السر من «حسابي».`;
  return (
    <Sheet title={`حساب ${p.who} جاهز`} say="كلمة السر تطلع هسه بس. إذا ضاعت، تطلع وحدة جديدة." onClose={onClose} foot={
      <>
        <Btn y i="dup" onClick={() => void run(() => copy(t), 'انّسخت')}>
          انسخ بيانات الدخول
        </Btn>
        {p.phone ? (
          <a className="btn ghost" href={`${wa(p.phone)}?text=${encodeURIComponent(t)}`} target="_blank" rel="noopener noreferrer">
            <Icon n="send" />
            ارسلها واتساب
          </a>
        ) : null}
      </>
    }>
      <dl className="pass">
        <dt>الإيميل</dt>
        <dd dir="ltr">{p.email}</dd>
        <dt>كلمة السر</dt>
        <dd dir="ltr">{p.password}</dd>
      </dl>
    </Sheet>
  );
}
