"""إعدادات المحرّك من متغيرات البيئة بس. ماكو أي قيمة سرية بالكود."""

from functools import cached_property
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ZIRU_", extra="ignore", frozen=True)

    db_url: SecretStr
    """اتصال مباشر أو session pooler، بدور ziru_engine. ما يصير transaction pooler لأن الأحداث الفورية تحتاج LISTEN."""
    db_pool: int = Field(default=10, ge=2, le=100)

    supabase_url: str = Field(pattern=r"^https?://[^/\s]+$")
    invoice_key: SecretStr
    """مفتاح توقيع رمز الفاتورة: 32 حرف على الأقل. إذا تغيّر، الرموز المطبوعة قبل ما تنفتح."""
    public_url: str = Field(pattern=r"^https?://[^/\s]+$")
    """عنوان المحرّك العام، ينكتب بالـQR."""

    origins: Annotated[tuple[str, ...], NoDecode] = ()
    env: Literal["prod", "dev"] = "prod"
    max_body: int = Field(default=65536, ge=1024, le=1_048_576)
    rate: int = Field(default=300, ge=10)
    """أقصى عدد طلبات بالدقيقة لكل شبكة."""
    checkout_rate: int = Field(default=60, ge=1)
    """طلبات الشراء بالدقيقة لكل شبكة. واسع لأن شركات الموبايل تخلي مشتركين هواي بعنوان واحد، والحد الأشد على الجهاز."""

    @field_validator("origins", mode="before")
    @classmethod
    def _split(cls, v: object) -> object:
        return tuple(x.strip() for x in v.split(",") if x.strip()) if isinstance(v, str) else v

    @field_validator("origins")
    @classmethod
    def _exact(cls, v: tuple[str, ...]) -> tuple[str, ...]:
        for o in v:
            if "*" in o or not o.startswith(("https://", "http://localhost")) or o.count("/") != 2:
                raise ValueError(f"أصل غير مقبول: {o}")
        return v

    @field_validator("invoice_key")
    @classmethod
    def _long(cls, v: SecretStr) -> SecretStr:
        if len(v.get_secret_value()) < 32:
            raise ValueError("مفتاح الفاتورة لازم 32 حرف على الأقل")
        return v

    @cached_property
    def issuer(self) -> str:
        return f"{self.supabase_url}/auth/v1"
