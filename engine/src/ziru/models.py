"""شكل كل شي يدخل ويطلع. أي حقل زايد ينرفض."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, model_validator

Status = Literal["new", "ok", "prep", "ship", "done", "cancel"]
OrderId = Annotated[str, Field(pattern=r"^[A-Z0-9]{8}$")]
ItemId = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")]
#: رقم JSON عادي بالجواب، وDecimal بالحساب
Num = Annotated[Decimal, PlainSerializer(lambda v: int(v) if v == v.to_integral_value() else float(v), return_type=float)]


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, frozen=True)


class Out(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Line(In):
    i: ItemId
    p: Annotated[int, Field(ge=0, le=1_000_000_000, description="السعر اللي شافه الزبون. إذا تغيّر ينرفض الطلب")]
    q: Annotated[Decimal, Field(gt=0, le=99999, decimal_places=3)]
    r: Annotated[str, Field(max_length=24)] = ""


class Buyer(In):
    name: Annotated[str, Field(min_length=2, max_length=60)]
    phone: Annotated[str, Field(pattern=r"^07[0-9]{9}$")]
    addr: Annotated[str, Field(min_length=3, max_length=190)]
    floor: Annotated[str, Field(max_length=20)] = ""
    day: Annotated[int, Field(ge=0, le=4_102_444_800_000)] = 0
    slot: Literal["", "am", "pm", "ev"] = ""
    note: Annotated[str, Field(max_length=200)] = ""


class ShopOrder(In):
    id: OrderId
    shop: ItemId
    items: Annotated[list[Line], Field(min_length=1, max_length=100)]
    note: Annotated[str, Field(max_length=200)] = ""


class Checkout(In):
    cust: Buyer
    orders: Annotated[list[ShopOrder], Field(min_length=1, max_length=12)]

    @model_validator(mode="after")
    def _once(self) -> Checkout:
        if len({o.id for o in self.orders}) != len(self.orders) or len({o.shop for o in self.orders}) != len(self.orders):
            raise ValueError("كل محل إله طلب واحد برقم خاص")
        return self


class OutLine(Out):
    i: str
    n: str
    u: str
    d: str
    p: Num
    q: Num
    r: str = ""


class OutBuyer(Out):
    name: str
    phone: str
    addr: str
    floor: str = ""
    day: int = 0
    slot: str = ""
    note: str = ""


class Step(Out):
    s: Status
    t: int


class Order(Out):
    id: str
    shopId: str
    shopName: str
    status: Status
    hist: list[Step]
    created: int
    items: list[OutLine]
    fee: Num
    total: Num
    cust: OutBuyer
    rv: dict[str, int] = {}


class Orders(Out):
    orders: list[Order]
    next: datetime | None = Field(default=None, description="حطه بـbefore حتى تجيب اللي قبله")


class SetStatus(In):
    status: Literal["ok", "prep", "ship", "done", "cancel"]


class Review(In):
    item: ItemId
    stars: Annotated[int, Field(ge=1, le=5)]
    text: Annotated[str, Field(max_length=300)] = ""


Auto = Literal["new", "ok"]


class NewPrinter(In):
    name: Annotated[str, Field(min_length=1, max_length=40)]
    paper: Literal[58, 80] = 80
    auto: Annotated[set[Auto], Field(description="new: ورقة تجهيز أول ما يوصل الطلب. ok: فاتورة أول ما ينقبل")] = {"ok"}


class EditPrinter(In):
    name: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    paper: Literal[58, 80] | None = None
    auto: set[Auto] | None = None


class PrinterOut(Out):
    id: UUID
    name: str
    paper: int
    auto: list[Auto]
    online: bool
    waiting: int
    failed: int
    created_at: datetime


class NewPrinterOut(Out):
    id: UUID
    token: str = Field(description="ينعرض مرة وحدة. ينحط ببرنامج الطباعة بالمحل")


class PrintAsk(In):
    kind: Literal["ticket", "invoice"] = "invoice"
    printer: UUID | None = None


class Queued(Out):
    queued: int


class JobResult(In):
    lease: UUID
    ok: bool
    error: Annotated[str, Field(max_length=200)] = ""


class StatementRow(Out):
    id: str
    at: datetime
    customer: str
    goods: Num
    fee: Num
    total: Num
    invoice: str = ""


class Statement(Out):
    shop: str
    since: date
    until: date
    orders: int
    canceled: int
    goods: Num
    fee: Num
    total: Num
    rows: list[StatementRow]


class AuditRow(Out):
    id: int
    at: datetime
    actor: UUID | None
    shop_id: str | None
    action: str
    ref: str
    req: str


class Audit(Out):
    rows: list[AuditRow]
    next: int | None = None


class Err(Out):
    error: str
    message: str
