from datetime import datetime
from pydantic import ConfigDict, EmailStr, Field, field_validator
from app.schemas.base import CamelModel


def _normalize_email(value: object) -> object:
    return value.strip().lower() if isinstance(value, str) else value


class UserBase(CamelModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=100)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        return _normalize_email(value)


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)


class UserUpdate(CamelModel):
    email: EmailStr | None = None
    full_name: str | None = Field(default=None, min_length=1, max_length=100)
    password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        return _normalize_email(value)


class UserRead(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    # Kế thừa ConfigDict từ CamelModel, chỉ cần thêm from_attributes
    model_config = ConfigDict(from_attributes=True)