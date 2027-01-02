"""الفاتورة وورقة التجهيز: PDF بعربي مضبوط، ونفسها نقاط لطابعة المحل الحرارية."""

import base64
import hashlib
import hmac
import re
from collections.abc import Callable
from datetime import datetime
from decimal import Decimal
from functools import cache
from pathlib import Path
from typing import Annotated, Final, Literal, cast
from zoneinfo import ZoneInfo

import pypdfium2 as pdfium
import segno
from fpdf import FPDF
from fpdf.fonts import TTFFont
from PIL import Image
from pydantic import BaseModel, BeforeValidator, ConfigDict

type Kind = Literal["invoice", "ticket"]

ASSETS: Final = Path(__file__).parent / "assets"
BAGHDAD: Final = ZoneInfo("Asia/Baghdad")
MONTHS: Final = ("كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول")
SLOTS: Final = {"am": "الصبح", "pm": "الظهر", "ev": "العصر"}
#: عرض الورقة بالمليمتر: كل مليمتر 8 نقاط بالطابعات الحرارية
PRINTABLE: Final = {80: 72, 58: 48}

_CTRL = re.compile(r"[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]")


_PHONE = re.compile(r"(?<!\d)(?:\+|00)?\d(?:[ -]?\d){9,13}(?!\d)")


def _phone(m: re.Match[str]) -> str:
    n = re.sub(r"^(?:\+|00)964[ -]?0?", "0", m[0])
    # الشارطة بين رقمين بعد حرف عربي تنقلب هم، بس الفراغ الثابت لا
    return re.sub(r"[ -]", "\u00a0", n.replace("+", "00"))


def clean(v: object) -> str:
    """نص الزبون ينطبع مثل ما هو، بلا رموز تحكم تقلب اتجاه السطر وتغش باسم أو رقم.

    الموبايل المكتوب بفراغات (0770 123 4567) تنقلب مجاميعه وسط الكلام العربي، فينربط بفراغ ما ينفصل ويبقى بترتيبه.
    """
    return _PHONE.sub(_phone, _CTRL.sub(" ", str(v if v is not None else "")).strip())


type Text = Annotated[str, BeforeValidator(clean)]


class _Part(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)


class Seller(_Part):
    name: Text = ""
    area: Text = ""
    phone: Text = ""


class Buyer(_Part):
    name: Text = ""
    phone: Text = ""
    addr: Text = ""
    floor: Text = ""
    day: int = 0
    slot: str = ""
    note: Text = ""


class Item(_Part):
    n: Text
    u: Text = ""
    p: Decimal
    q: Decimal
    r: Text = ""


class Coupon(_Part):
    code: str = ""
    off: Decimal = Decimal(0)


class Doc(_Part):
    """اللي ينكتب بالورقة. ينقرا من نسخة الفاتورة المحفوظة."""

    id: str
    created: int
    shop: Seller = Seller()
    cust: Buyer = Buyer()
    items: list[Item]
    fee: Decimal
    total: Decimal
    cp: Coupon | None = None


def money(v: Decimal | int | str) -> str:
    d = Decimal(v)
    s = f"{d:,.3f}".rstrip("0").rstrip(".")
    return s or "0"


def minus(v: Decimal) -> str:
    """علامة السالب قبل الرقم: بسطر عربي تنقلب وراه بلا علامة الاتجاه."""
    return "\u200e-" + money(v)


def _local(ms: float) -> datetime:
    return datetime.fromtimestamp(ms / 1000, BAGHDAD)


def plain(v: Decimal) -> str:
    """للإكسل: بلا فواصل وبلا أصفار زايدة."""
    return money(v).replace(",", "")


def day(ms: float) -> str:
    d = _local(ms)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def moment(ms: float) -> str:
    d = _local(ms)
    return f"{day(ms)}، {d.hour % 12 or 12}:{d.minute:02d} {'صباحاً' if d.hour < 12 else 'مساءً'}"


def when(c: Buyer) -> str:
    if not c.day:
        return "بأقرب وقت"
    s = SLOTS.get(c.slot, "")
    return day(c.day) + (f"، {s}" if s else "")


def number(year: int, n: int) -> str:
    # الشرطة المايلة تبقى بترتيبها وسط العربي، والشرطة العادية تنقلب
    return f"{year}/{n:06d}"


def stamp(key: bytes, order: str, shop: str, year: int, n: int) -> str:
    """رمز التحقق اللي بالـQR. بدون مفتاح الخادم ما ينصنع."""
    mac = hmac.new(key, f"inv1|{order}|{shop}|{year}|{n}".encode(), hashlib.sha256).digest()
    return base64.b32encode(mac[:15]).decode()


@cache
def _qr(text: str) -> tuple[tuple[int, ...], ...]:
    return tuple(tuple(r) for r in segno.make(text, error="m", micro=False).matrix)


class Sheet(FPDF):
    """ورقة من اليمين لليسار."""

    def __init__(self, w: float, h: float, pad: float) -> None:
        super().__init__(unit="mm", format=(w, h))
        self.pad = pad
        self.set_margin(pad)
        self.set_auto_page_break(False)
        self.add_font("plex", "", ASSETS / "IBMPlexSansArabic-Regular.ttf")
        self.add_font("plex", "B", ASSETS / "IBMPlexSansArabic-Bold.ttf")
        self.set_text_shaping(True, direction="rtl", script="arab", language="ara")
        self.set_creator("ZIRU MALL")
        self.set_lang("ar-IQ")

    def finish(self) -> bytes:
        try:
            return bytes(self.output())
        finally:
            self.shut()

    def shut(self) -> None:
        # ملفات الخط تنسد هسه، مو وقت ما يمر جامع الذاكرة
        for f in self.fonts.values():
            if isinstance(f, TTFFont):
                f.ttfont.close()

    def font(self, size: float, bold: bool = False) -> None:
        self.set_font("plex", "B" if bold else "", size)

    def lines(self, text: str, w: float) -> list[str]:
        """يقسم على الكلمات. الكلمة الأطول من السطر تنقص حتى ما تطلع برا الورقة."""
        out: list[str] = []
        cur = ""
        for word in filter(None, text.split(" ")):
            t = f"{cur} {word}" if cur else word
            if self.get_string_width(t) <= w:
                cur = t
                continue
            if cur:
                out.append(cur)
            while self.get_string_width(word) > w and len(word) > 1:
                # بحث ثنائي: كلمة طويلة متعمدة ما تشغل المعالج
                a, b = 1, len(word) - 1
                while a < b:
                    m = (a + b + 1) // 2
                    a, b = (m, b) if self.get_string_width(word[:m]) <= w else (a, m - 1)
                out.append(word[:a])
                word = word[a:]  # noqa: PLW2901
            cur = word
        if cur:
            out.append(cur)
        return out or [""]

    def text_block(self, text: str, x: float, w: float, lh: float, align: str = "R") -> None:
        for t in self.lines(text, w):
            self.set_x(x)
            self.cell(w, lh, t, align=align, new_x="LMARGIN", new_y="NEXT")

    def rule(self, gap: float, thick: float = 0.25, dash: bool = False) -> None:
        y = self.get_y() + gap
        self.set_line_width(thick)
        if dash:
            self.set_dash_pattern(1.2, 1)
        self.line(self.pad, y, self.w - self.pad, y)
        self.set_dash_pattern()
        self.set_y(y + gap)

    def qr(self, text: str, x: float, y: float, size: float) -> None:
        m = _qr(text)
        s = size / len(m)
        self.set_fill_color(0)
        for r, line in enumerate(m):
            c = 0
            while c < len(line):
                if not line[c]:
                    c += 1
                    continue
                e = c
                while e < len(line) and line[e]:
                    e += 1
                self.rect(x + c * s, y + r * s, (e - c) * s, s, style="F")
                c = e


def _receipt(p: Sheet, d: Doc, kind: Kind, *, title: str, link: str | None, void: bool) -> float:  # noqa: PLR0915
    w = p.w - 2 * p.pad
    small = p.w < 60
    base = 8.5 if small else 10
    lh = 4.3 if small else 5
    shop, c = d.shop, d.cust

    p.set_y(p.pad)
    p.font(base * 1.7, True)
    p.text_block(shop.name, p.pad, w, lh * 1.7, "C")
    p.font(base)
    sub = "، ".join(x for x in (shop.area, shop.phone) if x)
    if sub:
        p.text_block(sub, p.pad, w, lh, "C")
    p.rule(1.6, 0.5)

    p.font(base * 1.35, True)
    p.text_block(title, p.pad, w, lh * 1.4)
    if void:
        p.text_block("ملغاة", p.pad, w, lh * 1.4)
    p.font(base)
    p.text_block(f"رقم الطلب {d.id}", p.pad, w, lh)
    p.text_block(moment(d.created), p.pad, w, lh)
    p.rule(1.6, 0.25, dash=True)

    p.font(base * 1.1, True)
    p.text_block(c.name, p.pad, w, lh * 1.1)
    p.text_block(c.phone, p.pad, w, lh * 1.1)
    p.font(base)
    p.text_block(c.addr, p.pad, w, lh)
    if c.floor:
        p.text_block(c.floor, p.pad, w, lh)
    p.text_block(f"التوصيل: {when(c)}", p.pad, w, lh)
    if c.note:
        p.font(base, True)
        p.text_block(f"ملاحظة: {c.note}", p.pad, w, lh)
    p.rule(1.6, 0.25, dash=True)

    for it in d.items:
        p.font(base, True)
        p.text_block(it.n, p.pad, w, lh)
        p.font(base)
        y = p.get_y()
        qty = f"{money(it.q)} {it.u}"
        if kind == "ticket":
            p.font(base * 1.2, True)
            p.text_block(qty + (f"، {it.r}" if it.r else ""), p.pad, w, lh * 1.2)
        else:
            p.set_xy(p.pad, y)
            p.cell(w, lh, f"{qty} × {money(it.p)}", align="R")
            p.set_xy(p.pad, y)
            p.cell(w, lh, money(it.q * it.p), align="L", new_x="LMARGIN", new_y="NEXT")
        p.set_y(p.get_y() + 0.8)
    p.rule(1.2, 0.5)

    if kind == "ticket":
        p.font(base)
        p.text_block(f"المواد {len(d.items)}، المجموع {money(d.total)}", p.pad, w, lh)
    else:
        off = [(f"خصم الكوبون {d.cp.code}", minus(d.cp.off), False)] if d.cp else []
        for label, v, b in (("التوصيل", money(d.fee), False), *off, ("المجموع بالدينار", money(d.total), True)):
            p.font(base * (1.4 if b else 1), b)
            h = lh * (1.5 if b else 1.1)
            y = p.get_y()
            p.set_xy(p.pad, y)
            p.cell(w, h, label, align="R")
            p.set_xy(p.pad, y)
            p.cell(w, h, v, align="L", new_x="LMARGIN", new_y="NEXT")
        p.font(base)
        p.text_block("الدفع نقد عند الاستلام", p.pad, w, lh)
    if link:
        size = 22 if small else 26
        p.set_y(p.get_y() + 2.5)
        p.qr(link, (p.w - size) / 2, p.get_y(), size)
        p.set_y(p.get_y() + size + 1.5)
        p.font(base * 0.85)
        p.text_block("امسح الرمز حتى تتأكد إن الفاتورة صحيحة", p.pad, w, lh * 0.9, "C")
    _word(p, p.w / 2 - (12 if small else 15), p.get_y() + 3, 24 if small else 30)
    return p.get_y() + p.pad


def _word(p: Sheet, x: float, y: float, w: float) -> None:
    # الخطوط الرفيعة بالشعار تضيع بالطابعة الحرارية، فنسختها أثخن شوية
    p.image(str(ASSETS / ("word.svg" if p.w > 100 else "word-thermal.svg")), x, y, w)
    p.set_y(y + w * 108.7 / 452.7 + 1)


def _measured(paper: int, draw: Callable[[Sheet], float]) -> bytes:
    """الطول ينحسب أول، وبعدين الورقة تنرسم على قده."""

    def go(h: float) -> tuple[Sheet, float]:
        p = Sheet(PRINTABLE[paper], h, 1.5)
        p.add_page()
        return p, draw(p)

    probe, end = go(4000)
    probe.shut()
    p, _ = go(max(end + 2, PRINTABLE[paper] + 1))
    return p.finish()


def strip(d: Doc, paper: int, kind: Kind, *, title: str, link: str | None = None, void: bool = False) -> bytes:
    """ورقة حرارية: فاتورة أو ورقة تجهيز."""
    return _measured(paper, lambda p: _receipt(p, d, kind, title=title, link=link, void=void))


def trial(name: str, paper: int) -> bytes:
    """ورقة تجربة: تبين إن الربط شغّال والعرض مضبوط."""

    def draw(p: Sheet) -> float:
        w = p.w - 2 * p.pad
        p.set_y(p.pad)
        p.font(15, True)
        p.text_block("الطابعة شغّالة", p.pad, w, 8, "C")
        p.font(10)
        p.text_block(clean(name), p.pad, w, 5, "C")
        p.rule(2, 0.5)
        p.text_block("إذا الإطار مبين كامل والكلام واضح، كلشي جاهز.", p.pad, w, 5, "C")
        p.set_line_width(0.4)
        y = p.get_y() + 2
        p.rect(p.pad, y, w, 6)
        p.set_y(y + 7)
        _word(p, p.w / 2 - 12, p.get_y() + 3, 24)
        return p.get_y() + p.pad

    return _measured(paper, draw)


def a4(d: Doc, *, title: str, link: str, void: bool) -> bytes:  # noqa: PLR0915
    p = Sheet(210, 297, 16)
    w = p.w - 2 * p.pad
    shop, c = d.shop, d.cust
    cols = (("المادة", 82.0, "R"), ("الكمية", 32.0, "R"), ("سعر الوحدة", 32.0, "L"), ("المجموع", 32.0, "L"))

    def head() -> None:
        p.add_page()
        p.image(str(ASSETS / "mark.svg"), p.pad, p.pad, 13)
        p.set_y(p.pad - 1)
        p.font(20, True)
        p.text_block(shop.name, p.pad + 30, w - 30, 10.5)
        p.font(10.5)
        p.text_block("، ".join(x for x in (shop.area, shop.phone) if x), p.pad + 30, w - 30, 5.5)
        p.set_y(max(p.get_y(), p.pad + 18))
        p.rule(3, 0.6)

    def row(cells: list[str], bold: bool = False, size: float = 10.5) -> None:
        p.font(size, bold)
        parts = [p.lines(t, cw - 3) for t, (_, cw, _) in zip(cells, cols, strict=True)]
        h = max(len(x) for x in parts) * 5.4 + 2.6
        if p.get_y() + h > p.h - 28:
            foot()
            head()
            p.font(size, bold)
        y = p.get_y()
        x = p.w - p.pad
        for t, (_, cw, al) in zip(parts, cols, strict=True):
            x -= cw
            for i, line in enumerate(t):
                p.set_xy(x + 1.5, y + 1.3 + i * 5.4)
                p.cell(cw - 3, 5.4, line, align=al)
        p.set_y(y + h)
        p.set_line_width(0.5 if bold else 0.15)
        p.line(p.pad, p.get_y(), p.w - p.pad, p.get_y())

    def foot() -> None:
        p.set_y(p.h - 18)
        _word(p, p.w / 2 - 14, p.h - 19, 28)

    head()
    y = p.get_y()
    half: Callable[[float, float], tuple[float, float]] = lambda i, g: (p.pad + (w / 2 + g) * (1 - i), w / 2 - g)  # noqa: E731
    x0, wh = half(0, 4)
    p.font(16, True)
    p.set_y(y)
    p.text_block(title, x0, wh, 8)
    if void:
        p.text_block("ملغاة", x0, wh, 8)
    p.font(10.5)
    for t in (f"رقم الطلب {d.id}", moment(d.created), f"التوصيل: {when(c)}", "الدفع نقد عند الاستلام"):
        p.text_block(t, x0, wh, 5.6)
    end = p.get_y()
    x1, _ = half(1, 4)
    p.set_y(y)
    p.font(12, True)
    p.text_block(c.name, x1, wh, 8)
    p.font(10.5)
    for t in (c.phone, c.addr, c.floor, c.note):
        if t:
            p.text_block(t, x1, wh, 5.6)
    p.set_y(max(end, p.get_y()) + 7)

    row([x[0] for x in cols], bold=True)
    for it in d.items:
        row([it.n, f"{money(it.q)} {it.u}", money(it.p), money(it.q * it.p)])
    row(["التوصيل", "", "", money(d.fee)])
    if d.cp:
        row([f"خصم الكوبون {d.cp.code}", "", "", minus(d.cp.off)])
    row(["المجموع بالدينار", "", "", money(d.total)], bold=True, size=13)
    if p.get_y() + 44 > p.h - 24:
        foot()
        head()
    y = p.get_y() + 8
    p.qr(link, p.pad, y, 28)
    p.set_y(y + 9)
    p.font(10.5)
    p.text_block("امسح الرمز بكاميرا الموبايل حتى تتأكد إن الفاتورة صادرة من ZIRU MALL وما تغيّرت.", p.pad + 34, w - 34, 5.6)
    foot()
    return p.finish()


def raster(pdf: bytes, paper: int) -> Image.Image:
    """يحوّل الورقة لنقاط أسود وأبيض بعرض الطابعة بالضبط."""
    dots = PRINTABLE[paper] * 8
    doc = pdfium.PdfDocument(pdf)
    try:
        page = doc[0]
        shot = page.render(scale=dots / float(page.get_width()), grayscale=True)  # pyright: ignore[reportUnknownVariableType, reportUnknownMemberType, reportArgumentType, reportUnknownArgumentType]
        im = cast("Image.Image", shot.to_pil()).convert("L")  # pyright: ignore[reportUnknownMemberType]
    finally:
        doc.close()
    if im.width != dots:
        im = im.resize((dots, round(im.height * dots / im.width)))  # pyright: ignore[reportUnknownMemberType]
    return im.point([0] * 150 + [255] * 106).convert("1", dither=Image.Dither.NONE)  # pyright: ignore[reportUnknownMemberType]


def escpos(im: Image.Image) -> bytes:
    """أوامر ESC/POS: صورة على شرايح، تغذية، وقص. تشتغل على أغلب الطابعات الحرارية."""
    wb = im.width // 8
    inv = bytes(b ^ 0xFF for b in im.tobytes())
    out = bytearray(b"\x1b@")
    band = 200
    for y in range(0, im.height, band):
        h = min(band, im.height - y)
        out += b"\x1dv0\x00" + wb.to_bytes(2, "little") + h.to_bytes(2, "little") + inv[y * wb : (y + h) * wb]
    out += b"\x1bd\x03\x1dV\x42\x00"
    return bytes(out)
