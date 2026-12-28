"""كل خطأ يطلع للزبون برمز ثابت وجملة مفهومة. تفاصيل القاعدة تبقى بالسجل."""

from typing import Final

from psycopg import errors as pg


class Fail(Exception):
    def __init__(self, code: str, status: int | None = None) -> None:
        super().__init__(code)
        self.code = code
        known = CODES.get(code, CODES["server"])
        self.status = status or known[0]
        self.message = known[1]


CODES: Final[dict[str, tuple[int, str]]] = {
    "bad": (422, "البيانات ناقصة أو غلط"),
    "items": (422, "راجع المواد والكميات"),
    "cust": (422, "راجع الاسم والموبايل والعنوان"),
    "auth": (401, "سجّل دخولك أول"),
    "denied": (403, "ما عندك صلاحية"),
    "shop": (404, "المحل ما موجود"),
    "order": (404, "الطلب ما موجود"),
    "printer": (404, "الطابعة ما موجودة"),
    "gone": (404, "المنتج ما موجود بعد"),
    "taken": (409, "رقم الطلب مستعمل"),
    "price": (409, "السعر تغيّر، حدّث السلة"),
    "stock": (409, "الكمية ما تكفي بالمحل"),
    "late": (409, "المحل بدا يجهّز الطلب، اتصل بيه"),
    "early": (409, "الفاتورة تطلع بعد ما ينقبل الطلب"),
    "twice": (409, "قيّمت هذا المنتج قبل"),
    "full": (409, "وصلت الحد"),
    "lease": (409, "الورقة راحت لمحاولة ثانية"),
    "large": (413, "الطلب كبير"),
    "many": (429, "محاولات هواي، انتظر شوية"),
    "busy": (503, "السيرفر مشغول، حاول بعد شوية"),
    "server": (500, "صار خطأ عدنا"),
}


def from_db(e: pg.Error) -> Fail | None:
    """يترجم خطأ القاعدة المعروف. المجهول يرجع None ويطلع 500 بلا تفاصيل."""
    if isinstance(e, pg.RaiseException):
        code = e.diag.message_primary or ""
        return Fail(code) if code in CODES else None
    if isinstance(e, pg.InsufficientPrivilege):
        return Fail("denied")
    if isinstance(e, pg.LockNotAvailable | pg.QueryCanceled | pg.DeadlockDetected | pg.TooManyConnections):
        return Fail("busy")
    if isinstance(e, pg.CheckViolation | pg.NotNullViolation | pg.StringDataRightTruncation | pg.NumericValueOutOfRange | pg.DataError):
        return Fail("bad")
    return None
