from datetime import datetime
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel
from app.schemas.base import CamelModel

if TYPE_CHECKING:
    from app.models.display_settings import UserDisplaySettings

# Tăng số này khi đổi cấu trúc cài đặt (xem mục 1.3 của tài liệu thiết kế FR-03).
DISPLAY_SETTINGS_VERSION = 3  # 3: thêm reduce_motion, speech


# class CamelModel(BaseModel):
#     """JSON gửi/nhận dùng camelCase (fontSize) để khớp với frontend."""
#
#     model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class FocusSettings(CamelModel):
    enabled: bool = False
    dim_opacity: float = Field(default=0.6, ge=0.5, le=0.8)
    follow_pointer: bool = False  # Accepted for previously saved settings.
    line_count: Literal[1, 2, 3] = 1


class SpeechSettings(CamelModel):
    """Âm thanh: giọng đọc mặc định (trang đọc, Từ khó, popup giải nghĩa) và âm lượng chung của app."""

    # voiceURI của Web Speech API; rỗng = để trình duyệt chọn giọng tiếng Việt tốt nhất.
    voice_uri: str = Field(default="", max_length=300)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)
    # Âm lượng 0–1 cho mọi âm thanh của app (giọng đọc, âm mẫu bài phonics).
    volume: float = Field(default=1.0, ge=0, le=1)


class DisplaySettings(CamelModel):
    """Bộ cài đặt hiển thị. Trường thiếu sẽ lấy giá trị mặc định."""

    font_family: Literal["inter", "lexend", "arial", "verdana", "opendyslexic", "merriweather"] = "lexend"
    font_size: int = Field(default=20, ge=16, le=32)
    line_height: float = Field(default=1.8, ge=1.5, le=2.6)
    letter_spacing: float = Field(default=0.02, ge=0, le=0.2)
    theme: Literal["white", "cream", "mint", "blue", "dark", "navy"] = "white"
    column_width: int = Field(default=60, ge=30, le=80)
    focus: FocusSettings = Field(default_factory=FocusSettings)
    # True: luôn tắt hiệu ứng chuyển động; False: theo cài đặt "giảm chuyển động" của thiết bị.
    reduce_motion: bool = False
    speech: SpeechSettings = Field(default_factory=SpeechSettings)

    @field_validator("font_family", mode="before")
    @classmethod
    def normalize_retired_font(cls, value):
        return "inter" if value == "atkinson" else value


class DisplaySettingsWrite(CamelModel):
    """Nội dung gửi lên khi lưu: PUT /me/display-settings."""

    display: DisplaySettings


class DisplaySettingsRead(CamelModel):
    """Nội dung trả về khi đọc/lưu."""

    version: int
    updated_at: datetime
    display: DisplaySettings

    @classmethod
    def from_record(cls, record: "UserDisplaySettings") -> "DisplaySettingsRead":
        return cls(
            version=record.schema_version,
            updated_at=record.updated_at,
            display=DisplaySettings.model_validate(record.settings),
        )
