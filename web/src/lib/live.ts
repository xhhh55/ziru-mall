// الربط ويا القاعدة
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { API, KEY } from './api';
import { arr, num, obj, str } from './base';


export class LiveError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
interface Res<T> {
  data: T;
  error: { message: string } | null;
}
const must = <T>(r: Res<T>): T => {
  if (r.error) throw new LiveError(r.error.message);
  return r.data;
};

const make = (storageKey: string): SupabaseClient => createClient(API, KEY, { auth: { storageKey, detectSessionInUrl: false } });

async function invoke(c: SupabaseClient, name: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await c.functions.invoke(name, { body });
  if (error) throw new LiveError('net');
  const d = obj(data);
  if (d.error) throw new LiveError(str(d.error, 40));
  return d;
}

export interface CustomerRow {
  phone: string;
  data: unknown;
  cart: unknown;
}

/** جلسة الزبون */
export class Live {
  private secret: string | null = null;
  private constructor(
    private readonly c: SupabaseClient,
    private user: User | null,
    public me: CustomerRow | null,
  ) {
    try {
      this.secret = localStorage.getItem('tsh_key');
    } catch {
      /* الخزن مقفول */
    }
  }
  static async open(): Promise<Live> {
    const c = make('tsh_c');
    const { data } = await c.auth.getSession();
    const user = data.session?.user ?? null;
    const l = new Live(c, user, null);
    if (user) l.me = await l.row();
    return l;
  }
  private async row(): Promise<CustomerRow | null> {
    return must(await this.c.from('customers').select('phone,data,cart').eq('user_id', this.user!.id).maybeSingle<CustomerRow>());
  }
  private async rpc(f: string, a: Record<string, unknown>): Promise<unknown> {
    return must((await this.c.rpc(f, a)) as Res<unknown>);
  }
  /** الزبون بلا حساب: رمز سري طويل بجهازه يفتح طلباته بس */
  private key(): string {
    if (!this.secret) {
      this.secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('');
      try {
        localStorage.setItem('tsh_key', this.secret);
      } catch {
        /* يبقى لهذي الزيارة */
      }
    }
    return this.secret;
  }
  get known(): boolean {
    return this.secret !== null || this.me !== null;
  }
  mine = async (): Promise<unknown[]> => arr(await this.rpc('my_orders', { secret: this.secret ?? '' }));
  place = async (o: unknown): Promise<unknown> => this.rpc('place_order', { o, secret: this.key() });
  cancel = async (id: string): Promise<unknown> => this.rpc('cancel_order', { oid: id, secret: this.key() });
  coupon = async (code: string): Promise<unknown> => this.rpc('check_coupon', { code, secret: this.key() });
  askReturn = async (oid: string, r: unknown, pics: string[]): Promise<unknown> => this.rpc('ask_return', { oid, r, secret: this.secret, pics });
  stopReturn = async (rid: number): Promise<unknown> => this.rpc('stop_return', { rid, secret: this.secret });
  /** نص المحامي، إذا صاحب المول حط نصه */
  law = async (): Promise<unknown> => (must(await this.c.from('site').select('val').eq('key', 'legal').maybeSingle<{ val: unknown }>()))?.val;
  rate = async (oid: string, pid: string, n: number, txt: string): Promise<unknown> => this.rpc('add_review', { oid, pid, n, txt, secret: this.secret });
  tickets = async (): Promise<unknown[]> => arr(await this.rpc('my_tickets', { secret: this.secret }));
  openTicket = async (t: unknown): Promise<unknown> => this.rpc('open_ticket', { t, secret: this.key() });
  sayTicket = async (tid: number, txt: string): Promise<unknown> => this.rpc('say_ticket', { tid, txt, secret: this.key() });
  quotes = async (): Promise<unknown[]> => arr(await this.rpc('my_quotes', { secret: this.secret }));
  askQuote = async (q: unknown, pics: string[]): Promise<unknown> => this.rpc('ask_quote', { q, pics, secret: this.key() });
  quotePhotos = async (qid: string): Promise<string[]> => arr(await this.rpc('quote_photos', { qid, secret: this.secret })).filter((x): x is string => typeof x === 'string');
  takeOffers = async (qid: string, picks: unknown, c: unknown): Promise<unknown[]> => arr(await this.rpc('take_offers', { qid, picks, c, secret: this.secret }));
  closeQuote = async (qid: string): Promise<unknown> => this.rpc('close_quote', { qid, secret: this.secret });
  pushKey = async (): Promise<string> => str((await invoke(this.c, 'push', { do: 'key' })).key, 200);
  /** news: يريد إشعار العروض؟ null ما يغيّر اختياره */
  pushMe = async (s: unknown, news: boolean | null): Promise<unknown> => this.rpc('push_me', { s, secret: news ? this.key() : this.secret, ...(news === null ? {} : { nw: news }) });
  pushStop = async (e: string): Promise<unknown> => this.rpc('push_stop', { e, secret: this.secret });
  reviews = async (ids: string[]): Promise<{ id: number; name: string; stars: number; body: string; reply: string }[]> =>
    arr(must(await this.c.from('reviews').select('id,name,stars,body,reply').in('product_id', ids).eq('hidden', false).order('created_at', { ascending: false }).limit(20)))
      .map(obj)
      .map((r) => ({ id: num(r.id), name: str(r.name, 40), stars: num(r.stars, 1, 5), body: str(r.body, 300), reply: str(r.reply, 300) }));
  notes = async (): Promise<unknown[]> => arr(must(await this.c.from('notifications').select('id,kind,ref,title,body,read,created_at').order('id', { ascending: false }).limit(30)));
  seen = async (top: number): Promise<void> => {
    must(await this.c.from('notifications').update({ read: true }).eq('read', false).lte('id', top));
  };
  favs = async (): Promise<string[]> => arr(must(await this.c.from('favorites').select('product_id'))).map((r) => str(obj(r).product_id, 60));
  fav = async (id: string, on: boolean): Promise<void> => {
    if (on) must(await this.c.from('favorites').upsert({ user_id: this.user!.id, product_id: id }, { onConflict: 'user_id,product_id', ignoreDuplicates: true }));
    else must(await this.c.from('favorites').delete().eq('product_id', id));
  };
  smsOn = async (): Promise<boolean> => (await invoke(this.c, 'otp', { do: 'ready' })).sms === true;
  send = async (phone: string): Promise<void> => {
    await invoke(this.c, 'otp', { do: 'send', phone });
  };
  verify = async (phone: string, code: string): Promise<void> => {
    const r = await invoke(this.c, 'otp', { do: 'verify', phone, code });
    const { data, error } = await this.c.auth.verifyOtp({ token_hash: str(r.token, 400), type: 'magiclink' });
    if (error || !data.user) throw new LiveError('code');
    this.user = data.user;
    this.me = await this.row();
    if (this.secret) await this.rpc('link_orders', { secret: this.secret }).catch((e: unknown) => console.warn(e));
  };
  save = async (data: unknown): Promise<void> => {
    must(await this.c.from('customers').update({ data }).eq('user_id', this.user!.id).select('phone').single());
    if (this.me) this.me.data = data;
  };
  cart = async (cart: unknown): Promise<void> => {
    must(await this.c.from('customers').update({ cart }).eq('user_id', this.user!.id).select('phone').single());
  };
  out = async (forget: boolean): Promise<void> => {
    await this.c.auth.signOut({ scope: 'local' });
    if (forget)
      try {
        localStorage.removeItem('tsh_key');
      } catch {
        /* مقفول */
      }
  };
  drop = async (): Promise<void> => {
    await invoke(this.c, 'otp', { do: 'drop' });
  };
}
