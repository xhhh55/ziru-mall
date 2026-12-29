// إكسل بلا مكتبة: يقرا xlsx وcsv واللصق، ويكتب xlsx. كلشي بجهاز صاحب المحل، الملف ما يطلع منه
import { Oops } from './db';

export interface Tab {
  n: string;
  rows: string[][];
  /** صور ملصوقة بالملف: رقم السطر والصورة */
  pics: Map<number, Blob>;
}
const MAX_FILE = 80e6;
const MAX_XML = 150e6;
export const MAX_ROWS = 5000;
const MAX_COLS = 40;

/* ---------- الأرشيف ---------- */
interface Entry {
  m: number;
  at: number;
  size: number;
}
class Zip {
  private l = new Map<string, Entry>();
  private v: DataView;
  constructor(private b: Uint8Array) {
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let e = b.length - 22;
    for (const low = Math.max(0, e - 65535); e >= low && this.v.getUint32(e, true) !== 0x06054b50; ) e--;
    if (e < 0 || this.v.getUint32(e, true) !== 0x06054b50) throw new Oops('الملف خربان أو مو إكسل');
    let p = this.v.getUint32(e + 16, true);
    for (let i = this.v.getUint16(e + 10, true); i > 0 && p + 46 <= b.length && this.v.getUint32(p, true) === 0x02014b50; i--) {
      const nl = this.v.getUint16(p + 28, true);
      this.l.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), { m: this.v.getUint16(p + 10, true), size: this.v.getUint32(p + 20, true), at: this.v.getUint32(p + 42, true) });
      p += 46 + nl + this.v.getUint16(p + 30, true) + this.v.getUint16(p + 32, true);
    }
  }
  async bytes(n: string): Promise<Uint8Array | null> {
    const e = this.l.get(n);
    if (!e) return null;
    const at = e.at + 30 + this.v.getUint16(e.at + 26, true) + this.v.getUint16(e.at + 28, true);
    const raw = this.b.subarray(at, at + e.size);
    if (e.m === 0) return raw;
    if (e.m !== 8) throw new Oops('ضغط الملف غريب. احفظه من جديد بإكسل وجرّب');
    /* الحجم ينعد وهو ينفتح: ملف صغير يصير جيگات ما يوقّف الجهاز */
    const r = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const out: Uint8Array[] = [];
    let k = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      k += value.length;
      if (k > MAX_XML) {
        void r.cancel();
        throw new Oops('الملف كبير هواي. قسّمه على ملفين');
      }
      out.push(value);
    }
    const all = new Uint8Array(k);
    let o = 0;
    for (const x of out) {
      all.set(x, o);
      o += x.length;
    }
    return all;
  }
  async xml(n: string): Promise<Document | null> {
    const b = await this.bytes(n);
    return b && new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml');
  }
}
const all = (d: Document | Element, t: string): Element[] => [...d.getElementsByTagNameNS('*', t)];
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** مسار نسبي داخل الأرشيف */
function join(from: string, to: string): string {
  if (to.startsWith('/')) return to.slice(1);
  const p = from.split('/').slice(0, -1);
  for (const x of to.split('/')) if (x === '..') p.pop();
    else if (x !== '.') p.push(x);
  return p.join('/');
}
async function rels(z: Zip, part: string): Promise<Map<string, string>> {
  const i = part.lastIndexOf('/');
  const d = await z.xml(`${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`);
  return new Map((d ? all(d, 'Relationship') : []).filter((r) => r.getAttribute('TargetMode') !== 'External').map((r) => [r.getAttribute('Id') ?? '', join(part, r.getAttribute('Target') ?? '')]));
}
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp' };
const EMU = 12700;

/** الصور الملصوقة: كل صورة لسطر اللي أكثرها فوگه */
async function pictures(z: Zip, sheet: string, d: Document): Promise<Map<number, Blob>> {
  const out = new Map<number, Blob>();
  const id = all(d, 'drawing')[0]?.getAttributeNS(REL, 'id');
  const part = id && (await rels(z, sheet)).get(id);
  const w = part && (await z.xml(part));
  if (!w) return out;
  const r = await rels(z, part);
  const ht = new Map(all(d, 'row').map((x) => [Number(x.getAttribute('r')) - 1, Number(x.getAttribute('ht')) || 15]));
  const n = (e: Element | undefined, t: string): number => Number((e && all(e, t)[0]?.textContent) ?? 0);
  for (const a of [...all(w, 'twoCellAnchor'), ...all(w, 'oneCellAnchor')]) {
    const path = r.get(all(a, 'blip')[0]?.getAttributeNS(REL, 'embed') ?? '');
    const type = path && MIME[path.split('.').pop()!.toLowerCase()];
    if (!path || !type) continue;
    const f = all(a, 'from')[0];
    const t = all(a, 'to')[0];
    const y0 = n(f, 'row');
    let y = y0;
    if (t) {
      let best = -1;
      for (let i = y0; i <= Math.min(n(t, 'row'), y0 + 60); i++) {
        const h = (ht.get(i) ?? 15) * EMU;
        const c = (i === n(t, 'row') ? Math.min(h, n(t, 'rowOff')) : h) - (i === y0 ? Math.min(h, n(f, 'rowOff')) : 0);
        if (c > best) {
          best = c;
          y = i;
        }
      }
    }
    if (out.has(y)) continue;
    const b = await z.bytes(path);
    if (b) out.set(y, new Blob([b as BlobPart], { type }));
  }
  return out;
}
const col = (ref: string): number => {
  let c = 0;
  for (const ch of ref) {
    const k = ch.charCodeAt(0) - 64;
    if (k < 1 || k > 26) break;
    c = c * 26 + k;
  }
  return c - 1;
};
const trim = (rows: string[][]): string[][] => {
  while (rows.length && !rows.at(-1)!.some((c) => c)) rows.pop();
  return rows;
};
async function xlsx(b: Uint8Array): Promise<Tab[]> {
  const z = new Zip(b);
  const wb = await z.xml('xl/workbook.xml');
  if (!wb) throw new Oops('الملف مو إكسل. احفظه xlsx وجرّب');
  const wr = await rels(z, 'xl/workbook.xml');
  const path = (k: string): string | undefined => [...wr.values()].find((p) => p.endsWith(k));
  const ss = await z.xml(path('sharedStrings.xml') ?? 'xl/sharedStrings.xml');
  /* الهمس فوگ الحروف (rPh) مو من النص */
  const str = ss ? all(ss, 'si').map((s) => all(s, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent).join('')) : [];
  /* خلية منسّقة بالدولار: الرقم وحده ما يگول هالشي */
  const st = await z.xml(path('styles.xml') ?? 'xl/styles.xml');
  const usd = new Set<number>();
  if (st) {
    const f = new Set(all(st, 'numFmt').filter((x) => /\[\$(\$|USD|US\$)|"\$"|\\\$|(^|[^[])\$/.test(x.getAttribute('formatCode') ?? '')).map((x) => x.getAttribute('numFmtId')));
    all(all(st, 'cellXfs')[0] ?? st, 'xf').forEach((x, i) => f.has(x.getAttribute('numFmtId')) && usd.add(i));
  }
  const out: Tab[] = [];
  for (const s of all(wb, 'sheet')) {
    if (/hidden/i.test(s.getAttribute('state') ?? '')) continue;
    const part = wr.get(s.getAttributeNS(REL, 'id') ?? '');
    const d = part && (await z.xml(part));
    if (!d) continue;
    const rows: string[][] = [];
    let next = 0;
    for (const r of all(d, 'row')) {
      const y = (Number(r.getAttribute('r')) || next + 1) - 1;
      next = y + 1;
      if (y >= MAX_ROWS) break;
      while (rows.length <= y) rows.push([]);
      const line = rows[y]!;
      let x = -1;
      for (const c of all(r, 'c')) {
        const ref = c.getAttribute('r');
        x = ref ? col(ref) : x + 1;
        if (x >= MAX_COLS) break;
        const t = c.getAttribute('t');
        const v = all(c, 'v')[0]?.textContent ?? '';
        let o = t === 's' ? (str[Number(v)] ?? '') : t === 'inlineStr' ? all(c, 't').map((e) => e.textContent).join('') : t === 'e' ? '' : t === 'b' ? (v === '1' ? '1' : '0') : v;
        if (!t || t === 'n') {
          if (o && Number.isFinite(Number(o))) o = String(Math.round(Number(o) * 1e6) / 1e6) + (usd.has(Number(c.getAttribute('s'))) ? ' $' : '');
        }
        while (line.length <= x) line.push('');
        line[x] = o.replace(/\s+/g, ' ').trim();
      }
    }
    out.push({ n: s.getAttribute('name') ?? '', rows: trim(rows), pics: await pictures(z, part, d) });
  }
  return out;
}

/* ---------- النص ---------- */
function text(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    /* إكسل عربي قديم يحفظ csv بهذا الترميز */
    return new TextDecoder('windows-1256').decode(b);
  }
}
/** جدول من نص: تاب أو فاصلة أو فاصلة منقوطة، والاقتباس ينحترم */
export function table(t: string): string[][] {
  const s = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const head = s.split('\n').slice(0, 8).join('\n').replace(/"[^"]*"/g, '');
  const many = (c: string): number => head.split(c).length;
  const sep = many('\t') > 1 ? '\t' : many(';') > many(',') ? ';' : ',';
  /* قائمة سطر سطر بلا أعمدة: «كاشي 60×60 - 14,000». الفاصلة هنا جزء من الرقم */
  if (sep === ',' && !/"/.test(s) && s.split('\n').filter((l) => l.trim()).every((l) => l.replace(/(\d),(?=\d{3})/g, '$1').split(',').length === 1)) return s.split('\n').slice(0, MAX_ROWS).map((l) => [l.trim()]);
  const rows: string[][] = [[]];
  let c = '';
  let q = false;
  const end = (): void => {
    if (rows.at(-1)!.length < MAX_COLS) rows.at(-1)!.push(c.replace(/\s+/g, ' ').trim());
    c = '';
  };
  for (let i = 0; i < s.length; i++) {
    const h = s[i]!;
    if (q) {
      if (h !== '"') c += h;
      else if (s[i + 1] === '"') c += s[++i];
      else q = false;
    } else if (h === '"' && !c.trim()) {
      q = true;
      c = '';
    } else if (h === sep) end();
    else if (h === '\n') {
      end();
      if (rows.length >= MAX_ROWS) break;
      rows.push([]);
    } else c += h;
  }
  end();
  return trim(rows);
}
/** برامج المحاسبة هواي منها تطلّع صفحة ويب واسمها xls */
function html(t: string): string[][] {
  const d = new DOMParser().parseFromString(t, 'text/html');
  const big = [...d.querySelectorAll('table')].sort((a, b) => b.rows.length - a.rows.length)[0];
  return big ? trim([...big.rows].slice(0, MAX_ROWS).map((r) => [...r.cells].slice(0, MAX_COLS).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim()))) : [];
}
export async function read(f: File): Promise<Tab[]> {
  if (f.size > MAX_FILE) throw new Oops('الملف أكبر من 80 ميگا. قسّمه، أو نزّل الصور وحدها');
  const b = new Uint8Array(await f.arrayBuffer());
  const h = (b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!;
  if (h === 0x504b0304) return (await xlsx(b)).filter((t) => t.rows.length);
  if (h >>> 0 === 0xd0cf11e0) throw new Oops('هذا إكسل قديم أو عليه كلمة سر. افتحه، واحفظه باسم جديد بنوع xlsx');
  if (h === 0x25504446) throw new Oops('هذا PDF. نحتاج ملف إكسل، أو انسخ الجدول والصقه');
  const t = text(b);
  if (/\u0000/.test(t.slice(0, 2000))) throw new Oops('هذا النوع ما ينقرا. نحتاج xlsx أو csv');
  const rows = /<table/i.test(t.slice(0, 20000)) ? html(t) : table(t);
  return rows.length ? [{ n: '', rows, pics: new Map() }] : [];
}

/* ---------- الكتابة ---------- */
export type Cell = string | number | null;
export interface Out {
  n: string;
  rows: Cell[][];
  /** خانة تنختار من قائمة: رقم العمود ومكان القائمة */
  pick?: { c: number; from: string }[];
}
const CRC = /* @__PURE__ */ (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c;
  }
  return t;
})();
function crc(b: Uint8Array): number {
  let c = -1;
  for (const x of b) c = CRC[(c ^ x) & 255]! ^ (c >>> 8);
  return ~c >>> 0;
}
function pack(files: [string, string][]): Blob {
  const enc = new TextEncoder();
  const out: Uint8Array[] = [];
  const dir: Uint8Array[] = [];
  let at = 0;
  for (const [n, s] of files) {
    const nb = enc.encode(n);
    const b = enc.encode(s);
    const h = new Uint8Array(30 + nb.length);
    const v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint16(12, 0x5a21, true);
    v.setUint32(14, crc(b), true);
    v.setUint32(18, b.length, true);
    v.setUint32(22, b.length, true);
    v.setUint16(26, nb.length, true);
    h.set(nb, 30);
    const d = new Uint8Array(46 + nb.length);
    const w = new DataView(d.buffer);
    w.setUint32(0, 0x02014b50, true);
    w.setUint16(4, 20, true);
    d.set(h.subarray(4, 30), 6);
    w.setUint32(42, at, true);
    d.set(nb, 46);
    out.push(h, b);
    dir.push(d);
    at += h.length + b.length;
  }
  const size = dir.reduce((s, d) => s + d.length, 0);
  const e = new Uint8Array(22);
  const v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, files.length, true);
  v.setUint16(10, files.length, true);
  v.setUint32(12, size, true);
  v.setUint32(16, at, true);
  return new Blob([...out, ...dir, e] as BlobPart[], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const esc = (s: string): string =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const name = (c: number): string => (c >= 26 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + (c % 26));
/** ملف إكسل حقيقي: من اليمين، أول سطر عريض وثابت، والأرقام أرقام. النص يبقى نص حتى لو يبدي بمساواة */
export function book(l: Out[]): Blob {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const sheet = (o: Out): string => {
    const n = Math.max(1, ...o.rows.map((r) => r.length));
    const w = Array.from({ length: n }, (_, c) => Math.min(46, Math.max(11, ...o.rows.slice(0, 200).map((r) => String(r[c] ?? '').length + 3))));
    return `${X}<worksheet xmlns="${M}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${o.rows
      .map((r, y) => `<row r="${y + 1}">${r.map((c, x) => (c === null || c === '' ? '' : typeof c === 'number' && Number.isFinite(c) ? `<c r="${name(x)}${y + 1}" s="${y ? 2 : 1}"><v>${c}</v></c>` : `<c r="${name(x)}${y + 1}" t="inlineStr" s="${y ? 0 : 1}"><is><t xml:space="preserve">${esc(String(c))}</t></is></c>`)).join('')}</row>`)
      .join('')}</sheetData>${o.pick?.length ? `<dataValidations count="${o.pick.length}">${o.pick.map((p) => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${name(p.c)}2:${name(p.c)}2001"><formula1>${esc(p.from)}</formula1></dataValidation>`).join('')}</dataValidations>` : ''}</worksheet>`;
  };
  return pack([
    ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${l.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${REL}"><sheets>${l.map((o, i) => `<sheet name="${esc(o.n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${l.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    [
      'xl/styles.xml',
      `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE600"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    ...l.map((o, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheet(o)]),
  ]);
}
