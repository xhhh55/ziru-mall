// رسّام PDF داخل المتصفح: كل صفحة تنرسم بخط الموقع، لأن المتصفح هو اللي يوصل الحروف العربية صح.
// لا مكتبة ولا خادم، فالبيانات ما تطلع من الجهاز
import logo from '@/data/logo.json';

const W = 595;
const H = 842;
const M = 42;
/** 200 نقطة بالإنش: يكفي للطباعة ويبقى الملف خفيف */
const DPI = 200 / 72;
const INK = '#111827';
const MUT = '#5b616c';
const LINE = '#dcdcd8';
const SOFT = '#f4f4f3';
const YELLOW = '#ffe600';

export interface Col {
  t: string;
  /** حصة العمود من العرض */
  w: number;
  end?: boolean;
}
export type Block =
  | { k: 'h'; t: string }
  | { k: 'p'; t: string; soft?: boolean }
  | { k: 'kv'; l: [string, string][] }
  | { k: 'nums'; l: [string, string][] }
  | { k: 'table'; cols: Col[]; rows: string[][]; none?: string }
  | { k: 'sum'; l: [string, string][]; big: [string, string] }
  | { k: 'bars'; l: { t: string; v: number }[]; say: (v: number) => string };
export interface Paper {
  title: string;
  /** تحت العنوان: رقم وتاريخ */
  say: string;
  /** صاحب الورقة: المحل أو المول */
  by: [string, string];
  blocks: Block[];
  foot: string;
}
/** رقم سالب داخل سطر عربي يبقى علامته يم الرقم */
export const neg = (n: string): string => `\u2066-${n}\u2069`;
export const ltr = (t: string): string => `\u2066${t}\u2069`;

class Pen {
  readonly pages: HTMLCanvasElement[] = [];
  g!: CanvasRenderingContext2D;
  y = 0;
  constructor(
    private readonly p: Paper,
    private readonly fam: string,
  ) {
    this.page();
  }
  font(px: number, w = 400): void {
    this.g.font = `${w} ${px}px ${this.fam}`;
  }
  /** نص يبدي من اليمين، أو ينتهي يسار إذا end */
  text(t: string, x: number, y: number, px: number, w = 400, c = INK, end = false): void {
    this.font(px, w);
    this.g.fillStyle = c;
    this.g.textAlign = end ? 'left' : 'right';
    this.g.fillText(t, x, y);
  }
  wrap(t: string, max: number, px: number, w = 400): string[] {
    this.font(px, w);
    const out: string[] = [];
    for (const para of t.split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/).filter(Boolean)) {
        /* كلمة أطول من السطر: رابط أو كود */
        while (this.g.measureText(word).width > max && word.length > 1) {
          let n = word.length - 1;
          while (n > 1 && this.g.measureText(word.slice(0, n)).width > max) n--;
          if (line) out.push(line);
          line = '';
          out.push(word.slice(0, n));
          word = word.slice(n);
        }
        const next = line ? `${line} ${word}` : word;
        if (this.g.measureText(next).width > max && line) {
          out.push(line);
          line = word;
        } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  rect(x: number, y: number, w: number, h: number, c: string): void {
    this.g.fillStyle = c;
    this.g.fillRect(x, y, w, h);
  }
  private page(): void {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * DPI);
    cv.height = Math.round(H * DPI);
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('canvas');
    this.pages.push(cv);
    this.g = g;
    g.scale(DPI, DPI);
    g.direction = 'rtl';
    g.textBaseline = 'alphabetic';
    this.rect(0, 0, W, H, '#fff');
    const first = this.pages.length === 1;
    const k = first ? 30 / 100 : 17 / 100;
    /* العلامة بيمين الصفحة على مربع أصفر */
    const s = first ? 46 : 28;
    this.rect(W - M - s, M, s, s, YELLOW);
    g.save();
    const kk = Math.min((s * 0.66) / logo.mw, (s * 0.66) / 100, k * 2);
    g.translate(W - M - s / 2 - (logo.mw * kk) / 2, M + s / 2 - 50 * kk);
    g.scale(kk, kk);
    g.fillStyle = INK;
    for (const d of logo.mark) g.fill(new Path2D(d));
    g.restore();
    if (first) {
      this.text(this.p.title, W - M - s - 14, M + 21, 21, 700);
      this.text(this.p.say, W - M - s - 14, M + 41, 10.5, 400, MUT);
      this.text(this.p.by[0], M, M + 19, 14, 650, INK, true);
      this.text(this.p.by[1], M, M + 37, 10, 400, MUT, true);
      this.y = M + s + 24;
    } else {
      this.text(this.p.title, W - M - s - 10, M + 18, 12, 650);
      this.text(this.p.say, M, M + 18, 10, 400, MUT, true);
      this.y = M + s + 16;
    }
  }
  /** يضمن مساحة، وإذا ماكو يفتح صفحة. يرجع true إذا انفتحت */
  room(h: number): boolean {
    if (this.y + h <= H - M - 22) return false;
    this.page();
    return true;
  }
  end(): void {
    for (const [i, cv] of this.pages.entries()) {
      this.g = cv.getContext('2d')!;
      this.rect(M, H - M - 8, W - 2 * M, 0.7, LINE);
      this.text(this.p.foot, W - M, H - M + 7, 9, 400, MUT);
      if (this.pages.length > 1) this.text(`صفحة ${i + 1} من ${this.pages.length}`, M, H - M + 7, 9, 400, MUT, true);
    }
  }
}
function draw(p: Pen, b: Block, next?: Block['k']): void {
  const R = W - M;
  const full = W - 2 * M;
  if (b.k === 'h') {
    /* العنوان ما ينگطع عن جدوله */
    p.room(next === 'bars' ? 180 : 104);
    p.y += 8;
    p.text(b.t, R, p.y + 14, 14, 650);
    p.y += 26;
  } else if (b.k === 'p') {
    const l = p.wrap(b.t, full - (b.soft ? 24 : 0), 10.5);
    p.room(l.length * 16 + 14);
    if (b.soft) p.rect(M, p.y, full, l.length * 16 + 16, SOFT);
    for (const [i, t] of l.entries()) p.text(t, R - (b.soft ? 12 : 0), p.y + 12 + i * 16 + (b.soft ? 7 : 0), 10.5, 400, b.soft ? INK : MUT);
    p.y += l.length * 16 + (b.soft ? 28 : 12);
  } else if (b.k === 'kv') {
    /* عمودين، كل واحد اسمه فوق قيمته */
    const w = full / 2;
    for (let i = 0; i < b.l.length; i += 2) {
      const pair = b.l.slice(i, i + 2).map(([k, v]) => [k, p.wrap(v, w - 16, 11.5, 550)] as const);
      const h = Math.max(...pair.map(([, l]) => l.length)) * 16 + 20;
      p.room(h);
      for (const [j, [k, l]] of pair.entries()) {
        const x = R - j * w;
        p.text(k, x, p.y + 9, 9.5, 400, MUT);
        for (const [n, t] of l.entries()) p.text(t, x, p.y + 25 + n * 16, 11.5, 550);
      }
      p.y += h + 6;
    }
    p.y += 4;
  } else if (b.k === 'nums') {
    const n = 3;
    const gap = 8;
    const w = (full - gap * (n - 1)) / n;
    for (let i = 0; i < b.l.length; i += n) {
      p.room(60);
      for (const [j, [k, v]] of b.l.slice(i, i + n).entries()) {
        const x = R - j * (w + gap);
        p.rect(x - w, p.y, w, 50, SOFT);
        p.text(k, x - 12, p.y + 18, 9.5, 400, MUT);
        p.text(v, x - 12, p.y + 38, 15, 650);
      }
      p.y += 58;
    }
    p.y += 4;
  } else if (b.k === 'table') {
    const all = b.cols.reduce((a, c) => a + c.w, 0);
    const ws = b.cols.map((c) => (c.w / all) * full);
    const head = (): void => {
      p.rect(M, p.y, full, 24, INK);
      let x = R;
      for (const [i, c] of b.cols.entries()) {
        p.text(c.t, c.end ? x - ws[i]! + 8 : x - 8, p.y + 16, 9.5, 550, '#fff', c.end);
        x -= ws[i]!;
      }
      p.y += 24;
    };
    p.room(60);
    head();
    if (!b.rows.length && b.none) {
      p.text(b.none, R - 8, p.y + 18, 10.5, 400, MUT);
      p.y += 28;
    }
    for (const r of b.rows) {
      const cells = r.map((t, i) => p.wrap(t, ws[i]! - 16, 10.5));
      const h = Math.max(...cells.map((c) => c.length)) * 14.5 + 11;
      if (p.room(h)) head();
      let x = R;
      for (const [i, c] of cells.entries()) {
        for (const [n, t] of c.entries()) p.text(t, b.cols[i]!.end ? x - ws[i]! + 8 : x - 8, p.y + 16 + n * 14.5, 10.5, 400, INK, b.cols[i]!.end);
        x -= ws[i]!;
      }
      p.y += h;
      p.rect(M, p.y, full, 0.7, LINE);
    }
    p.y += 16;
  } else if (b.k === 'sum') {
    const w = 260;
    p.room(b.l.length * 20 + 44);
    for (const [k, v] of b.l) {
      p.text(k, M + w - 10, p.y + 13, 10.5, 400, MUT);
      p.text(v, M + 10, p.y + 13, 11, 500, INK, true);
      p.y += 20;
    }
    p.y += 4;
    p.rect(M, p.y, w, 36, YELLOW);
    p.text(b.big[0], M + w - 10, p.y + 23, 11.5, 600);
    p.text(b.big[1], M + 10, p.y + 23.5, 15, 700, INK, true);
    p.y += 52;
  } else {
    const h = 110;
    p.room(h + 34);
    const top = Math.max(1, ...b.l.map((x) => x.v));
    const w = full / b.l.length;
    p.rect(M, p.y + 16 + h, full, 0.8, LINE);
    for (const [i, x] of b.l.entries()) {
      const bh = (x.v / top) * h;
      if (x.v) p.rect(R - (i + 1) * w + Math.min(2, w * 0.15), p.y + 16 + h - bh, w - Math.min(4, w * 0.3), bh, INK);
    }
    const hi = b.l.find((x) => x.v === top);
    if (hi) p.text(`الأعلى ${hi.t}: ${b.say(hi.v)}`, R, p.y + 8, 9.5, 500);
    p.text(b.l[0]?.t ?? '', R, p.y + h + 31, 9.5, 400, MUT);
    if (b.l.length > 1) p.text(b.l.at(-1)!.t, M, p.y + h + 31, 9.5, 400, MUT, true);
    p.y += h + 46;
  }
}

/* ---------- الملف نفسه ---------- */
const enc = new TextEncoder();
/** النص بملف PDF: يونيكود كامل حتى العنوان العربي ينقرا */
const utf = (t: string): string => `<FEFF${[...t].flatMap((c) => Array.from({ length: c.length }, (_, i) => c.charCodeAt(i).toString(16).padStart(4, '0'))).join('').toUpperCase()}>`;
async function zip(b: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/** الصفحة صورة. المضغوطة بلا خسارة أنعم للحروف، وJPEG للمتصفح القديم */
async function shot(cv: HTMLCanvasElement): Promise<{ f: string; d: Uint8Array<ArrayBuffer> }> {
  if (typeof CompressionStream === 'function') {
    const px = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
    const row = cv.width * 3;
    const o = new Uint8Array((row + 1) * cv.height);
    for (let y = 0, i = 0, j = 0; y < cv.height; y++) {
      /* مرشّح PNG «الفرق عن السطر اللي فوق»: الأبيض يصير أصفار، فالملف يخف */
      o[j++] = 2;
      for (let x = 0; x < cv.width; x++, i += 4) for (let c = 0; c < 3; c++) o[j++] = (px[i + c]! - (y ? px[i + c - cv.width * 4]! : 0)) & 255;
    }
    return { f: `/Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${cv.width} >>`, d: await zip(o) };
  }
  const b = await new Promise<Blob | null>((y) => cv.toBlob(y, 'image/jpeg', 0.92));
  if (!b) throw new Error('canvas');
  return { f: '/Filter /DCTDecode', d: new Uint8Array(await b.arrayBuffer()) };
}
export async function pdf(p: Paper): Promise<Blob> {
  const fam = getComputedStyle(document.body).fontFamily;
  await Promise.all([400, 500, 550, 600, 650, 700].map((w) => document.fonts.load(`${w} 20px ${fam}`, 'فاتورة 123'))).catch(() => undefined);
  const pen = new Pen(p, fam);
  for (const [i, b] of p.blocks.entries()) draw(pen, b, p.blocks[i + 1]?.k);
  pen.end();
  const parts: (Uint8Array<ArrayBuffer> | string)[] = [];
  const at: number[] = [];
  let n = 0;
  const put = (x: Uint8Array<ArrayBuffer> | string): void => {
    parts.push(x);
    n += typeof x === 'string' ? enc.encode(x).length : x.length;
  };
  const obj = (id: number, body: string, data?: Uint8Array<ArrayBuffer>): void => {
    at[id] = n;
    put(`${id} 0 obj\n${body}\n`);
    if (data) {
      put('stream\n');
      put(data);
      put('\nendstream\n');
    }
    put('endobj\n');
  };
  put('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n');
  const N = pen.pages.length;
  obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (ar) /ViewerPreferences << /DisplayDocTitle true /Direction /R2L >> >>');
  obj(2, `<< /Type /Pages /Count ${N} /Kids [${pen.pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  const d = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  obj(3, `<< /Title ${utf(`${p.title} ${p.say}`.replace(/[\u2066-\u2069]/g, ''))} /Creator (ZIRU MALL) /CreationDate (D:${d}Z) >>`);
  for (const [i, cv] of pen.pages.entries()) {
    const id = 4 + i * 3;
    const im = await shot(cv);
    const c = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /P Do Q`);
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`);
    obj(id + 1, `<< /Length ${c.length} >>`, c);
    obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${im.f} /Length ${im.d.length} >>`, im.d);
    cv.width = 0;
  }
  const xref = n;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((x) => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
/** على الموبايل تنفتح نافذة المشاركة (واتساب، حفظ، طباعة)، وعلى الحاسبة ينزل الملف */
export async function give(file: string, b: Blob): Promise<void> {
  const f = new File([b], file, { type: b.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try {
      return await navigator.share({ files: [f] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
