'use client';
import { asset } from '@/lib/base';
import { useApp, useLoad, useMe } from '~/lib/app';
import { shops } from '~/lib/data';
import { Empty, Head, Wait } from './kit';
import { ShopLink } from './Poster';
import { ShopEdit } from './ShopForm';
import { Icon } from './Icon';

export function MyShop() {
  const me = useMe();
  const { v } = useApp();
  const q = useLoad(async () => (await shops()).find((s) => s.id === me.shop?.id) ?? null, [v.shops]);
  return (
    <>
      <Head t="معلومات المحل" say="اللي يشوفه الزبون بالطلب والسلة.">
        <a className="btn ghost" href={asset(`store/?id=${me.shop?.id}`)} target="_blank" rel="noopener">
          <Icon n="eye" />
          شوفه بالموقع
        </a>
      </Head>
      <div className="narrow">
        <Wait q={q}>{(s) => (s ? <><ShopLink s={s} /><ShopEdit s={s} saved={q.again} /></> : <Empty t="محلك ما موجود. راسل الإدارة" />)}</Wait>
      </div>
    </>
  );
}
